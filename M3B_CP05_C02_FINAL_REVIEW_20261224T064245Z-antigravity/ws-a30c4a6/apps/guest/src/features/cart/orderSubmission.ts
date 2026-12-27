/**
 * The only paths by which a guest order leaves the browser or its fate is settled.
 *
 * A submission whose answer was not seen keeps its payload, key and visit. The unchanged cart may
 * repeat it exactly; a changed cart is sent only after the server has said what became of it.
 */
import type { QueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type { OrderDto, OrderLineInput } from '@dineflow/contracts';
import { guestApi } from '../../lib/api.ts';
import { noteGuestCredential, rotateGuestCredential } from '../../lib/guestPrivacy.ts';
import { useGuestCartStore } from './cartStore.ts';
import { isUnsettled, readSubmission, writeSubmission, type Submission, type Unsettled } from './submission.ts';

export interface Visit {
  qrId: string;
  observedSessionId: string;
  scopeKey: string;
}

/** Answers meaning the bootstrap, and so the key scoped to it, can no longer be used or checked. */
const BOOTSTRAP_GONE = new Set(['BOOTSTRAP_REQUIRED', 'BOOTSTRAP_EXPIRED', 'CSRF_INVALID']);
const NOT_SERVED = new Set(['REJECTED', 'WITHDRAWN', 'EXPIRED']);

/** The server answered and refused; anything else leaves the outcome open. */
const refused = (err: unknown): err is DineFlowApiError =>
  err instanceof DineFlowApiError && err.status >= 400 && err.status < 500 && err.status !== 408;

export const toOrderItems = (scopeKey: string): OrderLineInput[] =>
  (useGuestCartStore.getState().cartsByScope[scopeKey] ?? []).map((l) => ({
    menuItemId: l.menuItemId,
    variantId: l.variantId,
    modifierOptionIds: l.modifierOptionIds,
    quantity: l.quantity,
    instructions: l.instructions,
    expectedPricingVersion: l.pricingVersion,
  }));

const busy = () => new Error('Your order is still being sent from this or another tab. Please wait a moment.');

const sending = new Set<string>();
export const isSending = (scopeKey: string) => sending.has(scopeKey);

/** One send or check per visit at a time, across tabs where the browser can coordinate them. */
async function exclusively<T>(scopeKey: string, work: () => Promise<T>): Promise<T> {
  const run = async () => {
    if (sending.has(scopeKey)) throw busy();
    sending.add(scopeKey);
    try {
      // Another tab may have changed the cart since this one last rendered.
      await useGuestCartStore.persist.rehydrate();
      return await work();
    } finally {
      sending.delete(scopeKey);
    }
  };
  if (!navigator.locks) return run();
  return navigator.locks.request(`dineflow-order:${scopeKey}`, { ifAvailable: true }, (lock) => {
    if (!lock) throw busy();
    return run();
  });
}

/** Write only while this submission is still the one on record: a privacy wipe must stay wiped. */
function update(scopeKey: string, key: string, next: Submission | null) {
  const current = readSubmission(scopeKey);
  if (isUnsettled(current) && current.key === key) writeSubmission(scopeKey, next);
}

function confirmed(scopeKey: string, attempt: Unsettled, order: OrderDto, signInFailed: boolean) {
  const current = readSubmission(scopeKey);
  if (!isUnsettled(current) || current.key !== attempt.key) return;
  if (!NOT_SERVED.has(order.decisionStatus)) {
    useGuestCartStore.getState().removeSent(scopeKey, attempt.lines);
  }
  writeSubmission(scopeKey, {
    state: 'CONFIRMED',
    orderNumber: order.displayNumber,
    decisionStatus: order.decisionStatus,
    lines: attempt.lines,
    signInFailed,
  });
}

/** Sign this browser back in after a lost first answer. False when the server will no longer do so. */
async function recover(qc: QueryClient, visit: Visit, bootstrapCsrf: string): Promise<boolean> {
  try {
    await rotateGuestCredential(qc, () =>
      guestApi.recoverGuest({ observedSessionId: visit.observedSessionId }, bootstrapCsrf),
    );
    noteGuestCredential(visit.scopeKey);
    return true;
  } catch (err) {
    if (refused(err)) return false;
    throw err;
  }
}

/**
 * A first order's key is scoped to the bootstrap it is sent under, so only one bootstrap may ever be
 * recorded for it: whoever records theirs first sends, anyone else stands down.
 */
async function bootstrapFor(visit: Visit, attempt: Unsettled): Promise<Unsettled> {
  const { qrId, observedSessionId, scopeKey } = visit;
  let csrfToken: string;
  try {
    ({ csrfToken } = await guestApi.bootstrapGuest({ qrId, observedSessionId }));
  } catch (err) {
    // No order request has left under this key, so there is nothing to be in doubt about.
    const current = readSubmission(scopeKey);
    if (isUnsettled(current) && current.key === attempt.key && !current.bootstrapCsrf) writeSubmission(scopeKey, null);
    throw err;
  }
  const current = readSubmission(scopeKey);
  if (!isUnsettled(current) || current.key !== attempt.key || current.bootstrapCsrf) throw busy();
  return { ...attempt, bootstrapCsrf: csrfToken };
}

/**
 * Send the cart, or repeat the unanswered request it still matches. Resolves SENT when the order was
 * placed normally, CONFIRMED when it exists but the guest has something to read first.
 */
export function sendOrder(
  qc: QueryClient,
  visit: Visit,
  approvedCsrf: string | null,
): Promise<'SENT' | 'CONFIRMED'> {
  const { qrId, observedSessionId, scopeKey } = visit;
  return exclusively(scopeKey, async () => {
    const items = toOrderItems(scopeKey);
    if (items.length === 0) throw new Error('Your cart is empty.');
    const payload = JSON.stringify(items);
    const previous = readSubmission(scopeKey);
    const repeating = isUnsettled(previous) ? previous : null;
    if ((repeating && repeating.payload !== payload) || previous?.state === 'CONFIRMED' || previous?.state === 'UNVERIFIABLE') {
      throw new Error('Please deal with your earlier order first.');
    }

    let attempt: Unsettled = repeating ?? {
      state: 'PENDING',
      kind: approvedCsrf === null ? 'INITIAL' : 'ADDITIONAL',
      sessionId: observedSessionId,
      key: crypto.randomUUID(),
      bootstrapCsrf: null,
      payload,
      lines: (useGuestCartStore.getState().cartsByScope[scopeKey] ?? []).map((l) => ({
        lineKey: l.lineKey,
        name: l.menuItemName,
        quantity: l.quantity,
      })),
    };
    // On record before anything is awaited: a closed browser or a second tab must be able to see it.
    attempt = { ...attempt, state: 'PENDING' };
    writeSubmission(scopeKey, attempt);
    if (attempt.kind === 'INITIAL' && !attempt.bootstrapCsrf) {
      attempt = await bootstrapFor(visit, attempt);
      writeSubmission(scopeKey, attempt);
    }

    const body = { qrId, observedSessionId, items };
    let order: OrderDto | null = null;
    let replayedCsrfMissing = false;
    try {
      if (attempt.kind === 'INITIAL') {
        const initial = await guestApi.submitInitialGuestOrder(body, attempt.bootstrapCsrf!, attempt.key);
        order = initial.order;
        if (initial.csrfToken) guestApi.setCsrfToken(initial.csrfToken);
        else replayedCsrfMissing = true;
      } else {
        await guestApi.submitGuestOrder(body, approvedCsrf ?? '', attempt.key);
      }
    } catch (err) {
      if (!refused(err)) {
        update(scopeKey, attempt.key, { ...attempt, state: 'UNKNOWN' });
      } else if (!repeating) {
        update(scopeKey, attempt.key, null);
      } else if (attempt.kind === 'INITIAL' && BOOTSTRAP_GONE.has(err.code)) {
        update(scopeKey, attempt.key, { state: 'UNVERIFIABLE', lines: attempt.lines });
      } else {
        // A refused repeat says nothing about the first send; only a check does.
        update(scopeKey, attempt.key, { ...attempt, state: 'UNKNOWN' });
      }
      throw err;
    }

    // A replayed first order carries no cookie: the answer that did was lost.
    if (replayedCsrfMissing && !(await recover(qc, visit, attempt.bootstrapCsrf!))) {
      confirmed(scopeKey, attempt, order!, true);
      return 'CONFIRMED';
    }
    noteGuestCredential(scopeKey);
    const current = readSubmission(scopeKey);
    if (isUnsettled(current) && current.key === attempt.key) {
      useGuestCartStore.getState().removeSent(scopeKey, attempt.lines);
      writeSubmission(scopeKey, null);
    }
    return 'SENT';
  });
}

/** Ask the server what became of the unanswered submission. An unreceived one can never arrive later. */
export function checkEarlierOrder(
  qc: QueryClient,
  visit: Visit,
  session: { csrfToken: string } | null,
): Promise<void> {
  const { observedSessionId, scopeKey } = visit;
  return exclusively(scopeKey, async () => {
    const attempt = readSubmission(scopeKey);
    if (!isUnsettled(attempt)) return;
    if (attempt.kind === 'INITIAL' && !attempt.bootstrapCsrf) {
      // The order request is only made once a bootstrap is on record, so none was.
      update(scopeKey, attempt.key, { state: 'NOT_RECEIVED' });
      return;
    }
    const unverifiable = () => update(scopeKey, attempt.key, { state: 'UNVERIFIABLE', lines: attempt.lines });
    let outcome;
    try {
      outcome =
        attempt.kind === 'INITIAL'
          ? await guestApi.reconcileInitialGuestOrder({ observedSessionId }, attempt.bootstrapCsrf!, attempt.key)
          : await guestApi.reconcileGuestOrder({ observedSessionId }, session?.csrfToken ?? '', attempt.key);
    } catch (err) {
      const gone = attempt.kind === 'INITIAL' && err instanceof DineFlowApiError && BOOTSTRAP_GONE.has(err.code);
      if (!gone) throw err;
      unverifiable();
      return;
    }
    if (outcome.outcome === 'NOT_COMMITTED') {
      update(scopeKey, attempt.key, { state: 'NOT_RECEIVED' });
      return;
    }
    // The lost first answer also carried this order's credential, whether or not an older one still works.
    const signedIn =
      attempt.kind === 'ADDITIONAL' || (await recover(qc, visit, attempt.bootstrapCsrf!)) || Boolean(session);
    confirmed(scopeKey, attempt, outcome.order, !signedIn);
  });
}
