/**
 * R04-I-01. A submission whose answer was not seen is settled before a changed cart can be sent,
 * and nothing already committed is sent again without the guest saying so.
 */
import '@testing-library/jest-dom/vitest';
import { QueryClient } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DineFlowApiError } from '@dineflow/api-client';
import {
  addRasam,
  cartNames,
  deferred,
  expired,
  guestSession,
  menu,
  QR,
  rasam,
  renderGuest,
  resetGuestStorage,
  returnToTab,
  settle,
  tableFor,
  unauthenticated,
} from '../../test/guestHarness.tsx';
import { useGuestCartStore } from './cartStore.ts';
import { toOrderItems } from './orderSubmission.ts';
import { writeSubmission } from './submission.ts';

const api = vi.hoisted(() => ({
  resolvePublicTable: vi.fn(),
  getPublicMenu: vi.fn(),
  getGuestSession: vi.fn(),
  getGuestOrders: vi.fn(),
  getGuestBill: vi.fn(),
  getGuestServiceRequests: vi.fn(),
  quoteGuestOrder: vi.fn(),
  bootstrapGuest: vi.fn(),
  submitInitialGuestOrder: vi.fn(),
  submitGuestOrder: vi.fn(),
  reconcileInitialGuestOrder: vi.fn(),
  reconcileGuestOrder: vi.fn(),
  recoverGuest: vi.fn(),
  setCsrfToken: vi.fn(),
}));
vi.mock('../../lib/api.ts', () => ({ guestApi: api }));
vi.mock('socket.io-client', () => ({ io: () => ({ on: () => {}, off: () => {}, disconnect: () => {} }) }));

const SCOPE = `${QR}::s1`;
const vada = { ...rasam, id: 'm2', name: 'Vada', sortOrder: 2 };
const line = { menuItemId: 'm1', variantId: null, quantity: 1, unitPriceMinor: '16000', lineAmountMinor: '16000', pricingVersion: 1, nameSnapshot: 'Rasam', modifiers: [] };
const lost = () => new TypeError('Failed to fetch');
const committed = (decisionStatus = 'ACCEPTED') => ({
  outcome: 'COMMITTED' as const,
  order: { id: 'o9', displayNumber: 'ORD-9', decisionStatus },
});
type Call = [{ items: Array<{ menuItemId: string; quantity: number }> }, string, string];
const sends = () => api.submitGuestOrder.mock.calls as Call[];

const quantities = () =>
  (useGuestCartStore.getState().cartsByScope[SCOPE] ?? []).map((l) => `${l.quantity} ${l.menuItemName}`);
const sendButton = () => screen.queryByRole('button', { name: /Submit order/ });
const click = async (name: string | RegExp) => {
  fireEvent.click(await screen.findByRole('button', { name }));
  await settle();
};
const openCart = async () => {
  if (!screen.queryByRole('dialog')) await click(/View cart|Review order/);
};
const closeCart = () => click('Close cart');
async function submit() {
  await openCart();
  const button = await screen.findByRole('button', { name: /Submit order/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await settle();
}
const addVada = async () => {
  await click('Customize and add Vada');
  await click(/Add to order/);
};
async function approvedGuest() {
  api.getGuestSession.mockResolvedValue(guestSession('s1'));
  const view = renderGuest();
  await waitFor(() => expect(api.getGuestOrders).toHaveBeenCalled());
  await settle();
  return view;
}
/** An approved guest sends one Rasam; the server commits it and the answer is lost. */
async function loseOneRasam() {
  const view = await approvedGuest();
  await addRasam();
  await submit();
  expect(screen.getByText('Failed to fetch')).toBeInTheDocument();
  return view;
}

beforeEach(() => {
  resetGuestStorage();
  api.resolvePublicTable.mockResolvedValue(tableFor('s1'));
  api.getPublicMenu.mockResolvedValue({ ...menu, items: [rasam, vada] });
  api.getGuestSession.mockRejectedValue(unauthenticated());
  api.getGuestOrders.mockResolvedValue({ orders: [] });
  api.getGuestBill.mockReturnValue(new Promise(() => {}));
  api.getGuestServiceRequests.mockResolvedValue({ sessionStatus: 'OPEN', requests: [] });
  api.quoteGuestOrder.mockImplementation(async (input: { items: Array<{ menuItemId: string; quantity: number }> }) => ({
    items: input.items.map((i) => ({ ...line, menuItemId: i.menuItemId, quantity: i.quantity })),
    subtotalMinor: '16000', demoCgstBps: 250, demoSgstBps: 250, cgstMinor: '400', sgstMinor: '400', estimatedTotalMinor: '16800',
  }));
  api.bootstrapGuest.mockResolvedValue({ csrfToken: 'boot-1' });
  api.submitGuestOrder.mockRejectedValueOnce(lost()).mockResolvedValue({ id: 'o10' });
  api.reconcileGuestOrder.mockResolvedValue(committed());
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('an edited cart after a lost answer', () => {
  it('cannot be sent until the earlier order is checked, then asks before sending the extra quantity', async () => {
    await loseOneRasam();
    await click('Increase quantity of Rasam');
    expect(sendButton()).not.toBeInTheDocument();

    await click('Check earlier order');
    expect(api.reconcileGuestOrder).toHaveBeenCalledWith({ observedSessionId: 's1' }, 'csrf-1', sends()[0]![2]);
    expect(screen.getByText(/Your earlier order was received/)).toBeInTheDocument();
    expect(screen.getByText(/ORD-9/)).toBeInTheDocument();
    expect(quantities()).toEqual(['1 Rasam']);
    expect(sendButton()).not.toBeInTheDocument();
    expect(sends()).toHaveLength(1);

    await click('Yes, order these too');
    await submit();
    expect(sends()).toHaveLength(2);
    expect(sends()[1]![0].items.map((i) => i.quantity)).toEqual([1]);
    expect(sends()[1]![2]).not.toBe(sends()[0]![2]);
    expect(quantities()).toEqual([]);
  });

  it('lets the guest drop the extra items instead', async () => {
    await loseOneRasam();
    await click('Increase quantity of Rasam');
    await click('Check earlier order');
    await click('Remove them');
    expect(quantities()).toEqual([]);
    expect(sends()).toHaveLength(1);
  });

  it('treats an added item the same way, keeping only what was never sent', async () => {
    await loseOneRasam();
    await closeCart();
    await addVada();
    await openCart();
    expect(sendButton()).not.toBeInTheDocument();
    await click('Check earlier order');
    expect(quantities()).toEqual(['1 Vada']);
  });

  it('sends nothing more when the quantity was reduced or the cart emptied', async () => {
    api.submitGuestOrder.mockReset().mockRejectedValue(lost());
    await approvedGuest();
    await addRasam();
    await openCart();
    await click('Increase quantity of Rasam');
    await submit();
    await click('Decrease quantity of Rasam');
    expect(sendButton()).not.toBeInTheDocument();
    await click('Remove');
    await closeCart();
    await openCart();
    await click('Check earlier order');
    expect(screen.getByText(/2 × Rasam/)).toBeInTheDocument();
    expect(quantities()).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Yes, order these too' })).not.toBeInTheDocument();
    await click('OK');
    expect(sends()).toHaveLength(1);
  });

  it('is still blocked after a reload', async () => {
    const view = await loseOneRasam();
    await click('Increase quantity of Rasam');
    view.unmount();
    renderGuest();
    await settle();
    await openCart();
    expect(sendButton()).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check earlier order' })).toBeInTheDocument();
  });

  it('can be sent, under a new key, once the server says the earlier one never arrived', async () => {
    api.reconcileGuestOrder.mockResolvedValue({ outcome: 'NOT_COMMITTED' });
    await loseOneRasam();
    await click('Increase quantity of Rasam');
    await click('Check earlier order');
    expect(screen.getByText(/was not received/)).toBeInTheDocument();
    expect(quantities()).toEqual(['2 Rasam']);
    await submit();
    expect(sends()[1]![0].items.map((i) => i.quantity)).toEqual([2]);
    expect(sends()[1]![2]).not.toBe(sends()[0]![2]);
  });

  it('stays blocked while the earlier order cannot be checked', async () => {
    api.reconcileGuestOrder.mockRejectedValue(lost());
    await loseOneRasam();
    await click('Increase quantity of Rasam');
    await click('Check earlier order');
    expect(screen.getByRole('button', { name: 'Check earlier order' })).toBeEnabled();
    expect(sendButton()).not.toBeInTheDocument();
    expect(sends()).toHaveLength(1);
  });

  it('keeps the whole cart when the earlier order was rejected', async () => {
    api.reconcileGuestOrder.mockResolvedValue(committed('REJECTED'));
    await loseOneRasam();
    await click('Increase quantity of Rasam');
    await click('Check earlier order');
    expect(screen.getByText(/nothing from it is being prepared/i)).toBeInTheDocument();
    expect(quantities()).toEqual(['2 Rasam']);
    await click('OK');
    expect(sendButton()).toBeInTheDocument();
  });
});

describe('the first order', () => {
  // Only a browser admitted before Start Ordering existed, still waiting for the waiter, sends first orders.
  const initialLost = async () => {
    api.getGuestSession.mockResolvedValue(guestSession('s1', 'PROVISIONAL'));
    api.submitInitialGuestOrder.mockRejectedValueOnce(lost()).mockResolvedValue({ csrfToken: '', order: {} });
    api.reconcileInitialGuestOrder.mockResolvedValue(committed('PENDING'));
    api.recoverGuest.mockImplementation(async () => {
      api.getGuestSession.mockResolvedValue(guestSession('s1', 'PROVISIONAL'));
      return { csrfToken: 'recovered' };
    });
    const view = renderGuest();
    await addRasam();
    await submit();
    return view;
  };

  it('is checked on its bootstrap, signs the guest back in and asks about extras', async () => {
    await initialLost();
    await click('Increase quantity of Rasam');
    await click('Check earlier order');
    const key = (api.submitInitialGuestOrder.mock.calls as Call[])[0]![2];
    expect(api.reconcileInitialGuestOrder).toHaveBeenCalledWith({ observedSessionId: 's1' }, 'boot-1', key);
    expect(api.recoverGuest).toHaveBeenCalledWith({ observedSessionId: 's1' }, 'boot-1');
    expect(quantities()).toEqual(['1 Rasam']);
    expect(api.submitInitialGuestOrder).toHaveBeenCalledTimes(1);
  });

  it('takes over the credential of the unanswered order even when an older one still works', async () => {
    api.getGuestSession.mockResolvedValue(guestSession('s1', 'PROVISIONAL'));
    api.submitInitialGuestOrder.mockRejectedValue(lost());
    api.reconcileInitialGuestOrder.mockResolvedValue(committed('PENDING'));
    api.recoverGuest.mockResolvedValue({ csrfToken: 'recovered' });
    renderGuest();
    await waitFor(() => expect(api.getGuestOrders).toHaveBeenCalled());
    await addRasam();
    await submit();
    await click('Check earlier order');
    expect(api.recoverGuest).toHaveBeenCalledWith({ observedSessionId: 's1' }, 'boot-1');
    expect(screen.queryByText(/could not be signed back in/i)).not.toBeInTheDocument();
  });

  it('still confirms the order when the phone can no longer be signed back in', async () => {
    api.reconcileInitialGuestOrder.mockResolvedValue(committed('PENDING'));
    api.recoverGuest.mockRejectedValue(new DineFlowApiError(401, 'RECOVERY_UNAVAILABLE', 'Please request staff re-verification.'));
    renderGuest();
    await addRasam();
    const [sent] = useGuestCartStore.getState().cartsByScope[SCOPE]!;
    writeSubmission(SCOPE, {
      state: 'UNKNOWN', kind: 'INITIAL', sessionId: 's1', key: 'key-1', bootstrapCsrf: 'boot-1',
      payload: JSON.stringify(toOrderItems(SCOPE)), lines: [{ lineKey: sent!.lineKey, name: 'Rasam', quantity: 1 }],
    });
    await openCart();
    // Not signed in, yet the very same order may still be repeated; a changed one may not.
    expect(sendButton()).toBeInTheDocument();
    await click('Check earlier order');
    expect(screen.getByText(/Your earlier order was received/)).toBeInTheDocument();
    expect(screen.getByText(/could not be signed back in/i)).toBeInTheDocument();
    expect(quantities()).toEqual([]);
  });

  it('asks the guest to see staff when the bootstrap has expired, and never resends by itself', async () => {
    await initialLost();
    api.submitInitialGuestOrder.mockRejectedValue(
      new DineFlowApiError(401, 'BOOTSTRAP_EXPIRED', 'Guest bootstrap session is invalid or expired.'),
    );
    await submit();
    expect(screen.getByText(/ask a member of staff/i)).toBeInTheDocument();
    expect(sendButton()).not.toBeInTheDocument();
    expect(api.submitInitialGuestOrder).toHaveBeenCalledTimes(2);
    expect(quantities()).toEqual(['1 Rasam']);
    await click('I have checked with staff');
    expect(sendButton()).toBeInTheDocument();
  });
});

describe('while the browser session is still being set up', () => {
  const record = () => JSON.parse(localStorage.getItem(`dineflow-guest-submission-v1:${SCOPE}`) ?? 'null') as
    | { state: string; key: string; bootstrapCsrf: string | null }
    | null;
  /** Let a held set-up call finish so the page does not stay busy into the next test. */
  const finish = async (boot: ReturnType<typeof deferred<{ csrfToken: string }>>) => {
    await act(async () => boot.resolve({ csrfToken: 'boot-1' }));
    await settle();
  };
  const startSlowFirstOrder = async () => {
    api.getGuestSession.mockResolvedValue(guestSession('s1', 'PROVISIONAL'));
    const boot = deferred<{ csrfToken: string }>();
    api.bootstrapGuest.mockReturnValue(boot.promise);
    api.submitInitialGuestOrder.mockResolvedValue({ csrfToken: 'csrf-1', order: {} });
    const view = renderGuest();
    await addRasam();
    await submit();
    return { boot, view };
  };

  it('has the order on record before anything is awaited', async () => {
    const { boot } = await startSlowFirstOrder();
    expect(record()).toMatchObject({ state: 'PENDING', bootstrapCsrf: null });
    await finish(boot);
  });

  it('leaves no doubt when the set-up fails, since nothing was sent', async () => {
    const { boot } = await startSlowFirstOrder();
    await act(async () => boot.reject(new TypeError('Failed to fetch')));
    await settle();
    expect(record()).toBeNull();
    expect(sendButton()).toBeInTheDocument();
  });

  it('does not send if another tab has taken the order over meanwhile', async () => {
    const { boot } = await startSlowFirstOrder();
    localStorage.setItem(
      `dineflow-guest-submission-v1:${SCOPE}`,
      JSON.stringify({ ...record()!, bootstrapCsrf: 'boot-other-tab' }),
    );
    await act(async () => boot.resolve({ csrfToken: 'boot-1' }));
    await settle();
    expect(api.submitInitialGuestOrder).not.toHaveBeenCalled();
    expect(record()).toMatchObject({ bootstrapCsrf: 'boot-other-tab' });
  });

  it('after the browser closed there, a check needs no server: nothing had been sent', async () => {
    const { boot } = await startSlowFirstOrder();
    const left = localStorage.getItem(`dineflow-guest-submission-v1:${SCOPE}`)!;
    // A new browser run: the same storage, none of the old page's in-memory state.
    cleanup();
    vi.resetModules();
    const fresh = await import('./orderSubmission.ts');
    expect(localStorage.getItem(`dineflow-guest-submission-v1:${SCOPE}`)).toBe(left);
    await fresh.checkEarlierOrder(new QueryClient(), { qrId: QR, observedSessionId: 's1', scopeKey: SCOPE }, null);
    expect(record()).toEqual({ state: 'NOT_RECEIVED' });
    expect(api.reconcileInitialGuestOrder).not.toHaveBeenCalled();
    // Had the old page survived instead, it would now stand down rather than send.
    await finish(boot);
    expect(api.submitInitialGuestOrder).not.toHaveBeenCalled();
  });
});

describe('losing the credential while an order is unsettled', () => {
  it('drops the dishes but still warns this visit, and nothing reaches the next one', async () => {
    await loseOneRasam();
    await closeCart();
    api.getGuestSession.mockRejectedValue(expired());
    await returnToTab();
    expect(cartNames(SCOPE)).toEqual([]);
    expect(JSON.stringify({ ...localStorage })).not.toContain('Rasam');
    await openCart();
    expect(screen.getByText(/ask a member of staff/i)).toBeInTheDocument();

    await closeCart();
    api.resolvePublicTable.mockResolvedValue(tableFor('s2'));
    api.getGuestSession.mockRejectedValue(unauthenticated());
    await returnToTab();
    expect(screen.queryByRole('button', { name: 'Review order' })).not.toBeInTheDocument();
  });
});

describe('concurrent use', () => {
  it('does not send again while the request is still in flight', async () => {
    const answer = deferred<{ id: string }>();
    api.submitGuestOrder.mockReset().mockReturnValue(answer.promise);
    await approvedGuest();
    await addRasam();
    await submit();
    await closeCart();
    await openCart();
    const again = screen.queryByRole('button', { name: /Submit order|Sending/ });
    if (again) fireEvent.click(again);
    await settle();
    expect(sends()).toHaveLength(1);
    await act(async () => answer.resolve({ id: 'o1' }));
    await settle();
    expect(quantities()).toEqual([]);
  });

  it('keeps items added while the order was in flight, without resending the rest', async () => {
    const answer = deferred<{ id: string }>();
    api.submitGuestOrder.mockReset().mockReturnValue(answer.promise);
    await approvedGuest();
    await addRasam();
    await submit();
    await closeCart();
    await addVada();
    await act(async () => answer.resolve({ id: 'o1' }));
    await settle();
    expect(quantities()).toEqual(['1 Vada']);
  });

  it('picks up what another tab wrote', async () => {
    await approvedGuest();
    await addRasam();
    const stored = JSON.parse(localStorage.getItem('dineflow-guest-cart-v1')!) as { state: { cartsByScope: Record<string, unknown[]> } };
    stored.state.cartsByScope[SCOPE] = [];
    localStorage.setItem('dineflow-guest-cart-v1', JSON.stringify(stored));
    await act(async () => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'dineflow-guest-cart-v1' }));
    });
    await settle();
    expect(quantities()).toEqual([]);
  });

  it('does not send while another tab holds the order lock', async () => {
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: { request: (_n: string, _o: unknown, run: (lock: null) => unknown) => Promise.resolve(run(null)) },
    });
    try {
      await approvedGuest();
      await addRasam();
      await submit();
      expect(screen.getByText(/another tab/i)).toBeInTheDocument();
      expect(sends()).toHaveLength(0);
      expect(quantities()).toEqual(['1 Rasam']);
    } finally {
      delete (navigator as { locks?: unknown }).locks;
    }
  });

  it('treats a plain rejection as final and uses a new key next time', async () => {
    api.submitGuestOrder.mockReset()
      .mockRejectedValueOnce(new DineFlowApiError(429, 'TOO_MANY_PENDING_REQUESTS', 'Too many pending orders.'))
      .mockResolvedValue({ id: 'o1' });
    await approvedGuest();
    await addRasam();
    await submit();
    await click('Increase quantity of Rasam');
    await submit();
    expect(sends()[1]![2]).not.toBe(sends()[0]![2]);
    expect(api.reconcileGuestOrder).not.toHaveBeenCalled();
  });
});
