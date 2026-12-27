import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGuestCartStore } from './cartStore.ts';
import { toOrderItems } from './orderSubmission.ts';
import { writeSubmission } from './submission.ts';
import {
  addRasam,
  cartNames,
  deferred,
  expired,
  guestSession,
  menu,
  QR,
  renderGuest,
  resetGuestStorage,
  returnToTab,
  settle,
  tableFor,
} from '../../test/guestHarness.tsx';

const api = vi.hoisted(() => ({
  resolvePublicTable: vi.fn(),
  getPublicMenu: vi.fn(),
  getGuestSession: vi.fn(),
  getGuestOrders: vi.fn(),
  getGuestBill: vi.fn(),
  getGuestServiceRequests: vi.fn(),
  quoteGuestOrder: vi.fn(),
  bootstrapGuest: vi.fn(),
  submitGuestOrder: vi.fn(),
  reconcileInitialGuestOrder: vi.fn(),
  recoverGuest: vi.fn(),
  setCsrfToken: vi.fn(),
}));
vi.mock('../../lib/api.ts', () => ({ guestApi: api }));
vi.mock('socket.io-client', () => ({ io: () => ({ on: () => {}, off: () => {}, disconnect: () => {} }) }));

const SCOPE = `${QR}::s1`;
const quote = {
  items: [{ menuItemId: 'm1', variantId: null, quantity: 1, unitPriceMinor: '16000', lineAmountMinor: '16000', pricingVersion: 1, nameSnapshot: 'Rasam', modifiers: [] }],
  subtotalMinor: '16000', demoCgstBps: 250, demoSgstBps: 250, cgstMinor: '400', sgstMinor: '400', estimatedTotalMinor: '16800',
};
/** The server committed, but the answer never reached the browser. */
const lost = () => new TypeError('Failed to fetch');

/** [body, csrf, idempotencyKey] of each call. */
const sends = () => api.submitGuestOrder.mock.calls as Array<[unknown, string, string]>;

async function submit() {
  if (!screen.queryByRole('button', { name: /Submit order/ })) {
    fireEvent.click(await screen.findByRole('button', { name: /View cart/ }));
  }
  const button = await screen.findByRole('button', { name: /Submit order/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await settle();
}
const closeCart = () => fireEvent.click(screen.getByRole('button', { name: 'Close cart' }));

beforeEach(() => {
  resetGuestStorage();
  api.resolvePublicTable.mockResolvedValue(tableFor('s1'));
  api.getPublicMenu.mockResolvedValue(menu);
  api.getGuestSession.mockResolvedValue(guestSession('s1')); // has pressed Start Ordering
  api.getGuestOrders.mockResolvedValue({ orders: [] });
  api.getGuestBill.mockReturnValue(new Promise(() => {}));
  api.getGuestServiceRequests.mockResolvedValue({ sessionStatus: 'OPEN', requests: [] });
  api.quoteGuestOrder.mockResolvedValue(quote);
  api.submitGuestOrder.mockRejectedValueOnce(lost()).mockResolvedValue({ id: 'o1' });
  api.recoverGuest.mockResolvedValue({ csrfToken: 'recovered' });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

async function loseTheFirstAnswer() {
  const view = renderGuest();
  await waitFor(() => expect(api.getGuestOrders).toHaveBeenCalled());
  await settle();
  await addRasam();
  await submit();
  expect(screen.getByText('Failed to fetch')).toBeInTheDocument();
  expect(cartNames(SCOPE)).toEqual(['Rasam']);
  return view;
}

function expectSameRequestRepeated() {
  expect(sends()).toHaveLength(2);
  const [first, second] = sends();
  expect(second).toEqual(first);
  expect(second![1]).toBe('csrf-1');
  expect(api.bootstrapGuest).not.toHaveBeenCalled();
}

describe('retrying the first order after its answer was lost repeats the same request', () => {
  it('reuses the key, the items and the access, and empties the cart once', async () => {
    await loseTheFirstAnswer();
    await submit();
    expectSameRequestRepeated();
    expect(api.recoverGuest).not.toHaveBeenCalled();
    expect(api.setCsrfToken).not.toHaveBeenCalledWith('');
    expect(cartNames(SCOPE)).toEqual([]);
  });

  it('does so after the cart was closed and reopened', async () => {
    await loseTheFirstAnswer();
    closeCart();
    await submit();
    expectSameRequestRepeated();
  });

  it('does so after a page reload', async () => {
    const view = await loseTheFirstAnswer();
    view.unmount();
    renderGuest();
    await settle();
    await submit();
    expectSameRequestRepeated();
  });

  it('ignores a 401 from the replaced credential while recovering', async () => {
    const orders = deferred<never>();
    let finish!: (value: { csrfToken: string }) => void;
    api.recoverGuest.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    api.reconcileInitialGuestOrder.mockResolvedValue({ outcome: 'COMMITTED', order: { id: 'o9', displayNumber: 'ORD-9', decisionStatus: 'PENDING' } });
    // A first order from before Start Ordering: its answer was lost, its cookie arrived, and one read is in flight.
    api.getGuestSession.mockResolvedValue(guestSession('s1', 'PROVISIONAL'));
    renderGuest();
    await addRasam();
    const [sent] = useGuestCartStore.getState().cartsByScope[SCOPE]!;
    await act(async () => writeSubmission(SCOPE, {
      state: 'UNKNOWN', kind: 'INITIAL', sessionId: 's1', key: 'key-1', bootstrapCsrf: 'boot-1',
      payload: JSON.stringify(toOrderItems(SCOPE)), lines: [{ lineKey: sent!.lineKey, name: 'Rasam', quantity: 1 }],
    }));
    api.getGuestOrders.mockClear();
    api.getGuestOrders.mockReturnValueOnce(orders.promise);
    await returnToTab();
    await waitFor(() => expect(api.getGuestOrders).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole('button', { name: /View cart/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Check earlier order' }));
    await settle();
    await act(async () => orders.reject(expired()));
    await settle();
    expect(api.recoverGuest).toHaveBeenCalledWith({ observedSessionId: 's1' }, 'boot-1');
    expect(api.setCsrfToken).not.toHaveBeenCalledWith('');
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
    await act(async () => finish({ csrfToken: 'recovered' }));
    await settle();
    expect(api.setCsrfToken).toHaveBeenCalledWith('recovered');
    expect(cartNames(SCOPE)).toEqual([]);
    expect(sends()).toHaveLength(0);
  });

  it('uses a new key for the next order after one succeeded', async () => {
    api.submitGuestOrder.mockReset().mockResolvedValue({ id: 'o1' });
    renderGuest();
    await settle();
    await addRasam();
    await submit();
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    await addRasam();
    await submit();
    expect(sends()).toHaveLength(2);
    const [first, second] = sends();
    expect(second![2]).not.toBe(first![2]);
  });
});

describe('retrying an additional order after its answer was lost', () => {
  it('repeats the key after the cart was closed and reopened', async () => {
    api.getGuestSession.mockResolvedValue(guestSession('s1'));
    renderGuest();
    await waitFor(() => expect(api.getGuestOrders).toHaveBeenCalled());
    await settle();
    await addRasam();
    await submit();
    closeCart();
    await submit();
    const calls = api.submitGuestOrder.mock.calls as Array<[unknown, string, string]>;
    expect(calls).toHaveLength(2);
    expect(calls[1]![2]).toBe(calls[0]![2]);
    expect(cartNames(SCOPE)).toEqual([]);
  });
});
