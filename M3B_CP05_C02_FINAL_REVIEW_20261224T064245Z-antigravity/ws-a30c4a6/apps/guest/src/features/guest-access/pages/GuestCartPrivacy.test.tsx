import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  unauthenticated,
} from '../../../test/guestHarness.tsx';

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
  promoteGuest: vi.fn(),
  setCsrfToken: vi.fn(),
}));
const socket = vi.hoisted(() => {
  const handlers = new Map<string, Set<(payload?: unknown) => void>>();
  return {
    handlers,
    emit: (event: string, payload?: unknown) => handlers.get(event)?.forEach((h) => h(payload)),
    io: () => ({
      on: (e: string, h: (p?: unknown) => void) => (handlers.get(e) ?? handlers.set(e, new Set()).get(e)!).add(h),
      off: (e: string, h: (p?: unknown) => void) => handlers.get(e)?.delete(h),
      disconnect: () => {},
    }),
  };
});
vi.mock('../../../lib/api.ts', () => ({ guestApi: api }));
vi.mock('socket.io-client', () => ({ io: socket.io }));

const SCOPE = `${QR}::s1`;
const quote = {
  items: [{ menuItemId: 'm1', variantId: null, quantity: 1, unitPriceMinor: '16000', lineAmountMinor: '16000', pricingVersion: 1, nameSnapshot: 'Rasam', modifiers: [] }],
  subtotalMinor: '16000', demoCgstBps: 250, demoSgstBps: 250, cgstMinor: '400', sgstMinor: '400', estimatedTotalMinor: '16800',
};

/** The guest signs in (credential held for visit s1), then the next session read fails with `error`. */
async function signedInGuestWithCart() {
  api.getGuestSession.mockResolvedValue(guestSession('s1'));
  const view = renderGuest();
  await waitFor(() => expect(api.getGuestOrders).toHaveBeenCalled());
  await settle();
  await addRasam();
  expect(cartNames(SCOPE)).toEqual(['Rasam']);
  return view;
}

async function submitFirstOrder() {
  fireEvent.click(screen.getByRole('button', { name: /View cart/ }));
  const submit = await screen.findByRole('button', { name: /Submit order/ });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  await waitFor(() => expect(api.submitInitialGuestOrder).toHaveBeenCalledTimes(1));
  await settle();
  // The page moves to Orders after submitting.
  fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
}

beforeEach(() => {
  resetGuestStorage();
  socket.handlers.clear();
  api.resolvePublicTable.mockResolvedValue(tableFor('s1'));
  api.getPublicMenu.mockResolvedValue(menu);
  api.getGuestSession.mockRejectedValue(unauthenticated());
  api.getGuestOrders.mockResolvedValue({ orders: [] });
  api.getGuestBill.mockReturnValue(new Promise(() => {}));
  api.getGuestServiceRequests.mockResolvedValue({ sessionStatus: 'OPEN', requests: [] });
  api.quoteGuestOrder.mockResolvedValue(quote);
  api.bootstrapGuest.mockResolvedValue({ csrfToken: 'boot-csrf' });
  api.submitInitialGuestOrder.mockResolvedValue({ csrfToken: 'csrf-1' });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('cart is kept while a guest is not yet signed in', () => {
  it('keeps the cart when the first "no credential" answer arrives after a dish was added', async () => {
    const first = deferred<never>();
    api.getGuestSession.mockReturnValueOnce(first.promise);
    renderGuest();
    await addRasam();
    await act(async () => first.reject(unauthenticated()));
    await settle();
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
    expect(screen.getByRole('button', { name: /View cart/ })).toBeInTheDocument();
  });

  it('keeps the cart when a first-time guest switches tabs and returns', async () => {
    renderGuest();
    await addRasam();
    const before = api.getGuestSession.mock.calls.length;
    await returnToTab();
    expect(api.getGuestSession.mock.calls.length).toBeGreaterThan(before);
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
  });

  it('keeps the cart when the browser still has a dead cookie from an earlier visit', async () => {
    api.getGuestSession.mockRejectedValue(expired());
    renderGuest();
    await addRasam();
    await returnToTab();
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
  });

  it('ignores a slow pre-sign-in answer that lands after the first order was submitted', async () => {
    const first = deferred<never>();
    api.getGuestSession.mockReturnValueOnce(first.promise).mockResolvedValue(guestSession('s1', 'PROVISIONAL'));
    renderGuest();
    await addRasam();
    await submitFirstOrder();
    // A new session read is made for the new credential instead of reusing the old one.
    expect(api.getGuestSession).toHaveBeenCalledTimes(2);
    await addRasam();
    await act(async () => first.reject(unauthenticated()));
    await settle();
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
    expect(api.setCsrfToken).not.toHaveBeenCalledWith('');
    expect(api.submitInitialGuestOrder).toHaveBeenCalledTimes(1);
  });
});

describe('cart and private data do not survive a lost credential or a turnover', () => {
  it('clears the cart when the credential held for this visit is gone (expired cookie)', async () => {
    await signedInGuestWithCart();
    api.getGuestSession.mockRejectedValue(unauthenticated());
    await returnToTab();
    expect(cartNames(SCOPE)).toEqual([]);
    expect(api.setCsrfToken).toHaveBeenLastCalledWith('');
  });

  it('clears the cart after a reload when the held credential was revoked meanwhile', async () => {
    const view = await signedInGuestWithCart();
    view.unmount();
    api.getGuestSession.mockRejectedValue(expired());
    renderGuest();
    await settle();
    await settle();
    expect(cartNames(SCOPE)).toEqual([]);
  });

  it('clears the cart when a credential created by submitting is lost before any session read', async () => {
    const afterSubmit = deferred<never>();
    api.getGuestSession.mockRejectedValueOnce(unauthenticated()).mockReturnValue(afterSubmit.promise);
    renderGuest();
    await addRasam();
    await submitFirstOrder();
    await addRasam();
    await act(async () => afterSubmit.reject(expired()));
    await settle();
    expect(cartNames(SCOPE)).toEqual([]);
  });

  it('clears the cart on a guest.revoked event', async () => {
    await signedInGuestWithCart();
    api.getGuestSession.mockRejectedValue(expired());
    await act(async () => socket.emit('guest.revoked'));
    await settle();
    expect(cartNames(SCOPE)).toEqual([]);
  });

  it('clears everything when the table is no longer active', async () => {
    renderGuest();
    await addRasam();
    api.resolvePublicTable.mockResolvedValue(tableFor(null));
    await returnToTab();
    expect(cartNames(SCOPE)).toEqual([]);
  });

  it('drops the previous visit’s cart when the table turns over, even for a guest who never signed in', async () => {
    renderGuest();
    await addRasam();
    api.resolvePublicTable.mockResolvedValue(tableFor('s2'));
    await returnToTab();
    expect(cartNames(SCOPE)).toEqual([]);
    expect(cartNames(`${QR}::s2`)).toEqual([]);
  });

  it('drops the previous visit’s cart on reload after a turnover', async () => {
    const view = renderGuest();
    await addRasam();
    view.unmount();
    api.resolvePublicTable.mockResolvedValue(tableFor('s2'));
    renderGuest();
    await settle();
    await settle();
    expect(cartNames(SCOPE)).toEqual([]);
  });

  it('drops another table’s cart once its credential is found lost, keeping the current one', async () => {
    api.getGuestSession.mockResolvedValue(guestSession('s9'));
    api.resolvePublicTable.mockResolvedValue(tableFor('s9'));
    const other = renderGuest('tbl_other');
    await waitFor(() => expect(api.getGuestOrders).toHaveBeenCalled());
    await settle();
    await addRasam();
    other.unmount();

    api.resolvePublicTable.mockResolvedValue(tableFor('s1'));
    const session = deferred<never>();
    api.getGuestSession.mockReturnValue(session.promise);
    renderGuest();
    await addRasam();
    await act(async () => session.reject(expired()));
    await settle();
    expect(cartNames('tbl_other::s9')).toEqual([]);
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
  });
});

describe('promotion swaps the credential during first-time sign-in', () => {
  const awaitingPromotion = { ...guestSession('s1', 'PROVISIONAL'), promotionReady: true };

  async function promotingGuestWithCart() {
    const orders = deferred<never>();
    const promotion = deferred<ReturnType<typeof guestSession>>();
    api.getGuestSession.mockResolvedValue(awaitingPromotion);
    api.getGuestOrders.mockReturnValueOnce(orders.promise);
    api.promoteGuest.mockReturnValue(promotion.promise);
    renderGuest();
    await waitFor(() => expect(api.promoteGuest).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(api.getGuestOrders).toHaveBeenCalledTimes(1));
    await addRasam();
    return { orders, promotion };
  }

  const finishPromotion = async (promotion: { resolve: (v: ReturnType<typeof guestSession>) => void }) => {
    api.getGuestSession.mockResolvedValue(guestSession('s1'));
    await act(async () => promotion.resolve(guestSession('s1')));
    await settle();
  };

  it('keeps the cart when a read with the old cookie fails while promotion is still in flight', async () => {
    const { orders, promotion } = await promotingGuestWithCart();
    await act(async () => orders.reject(expired()));
    await settle();
    await finishPromotion(promotion);
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
  });

  it('keeps the cart when a read with the old cookie fails after promotion finished', async () => {
    const { orders, promotion } = await promotingGuestWithCart();
    await finishPromotion(promotion);
    await act(async () => orders.reject(expired()));
    await settle();
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
  });

  it('still clears the cart when the promoted credential is later revoked', async () => {
    const { promotion } = await promotingGuestWithCart();
    await finishPromotion(promotion);
    api.getGuestSession.mockRejectedValue(expired());
    await returnToTab();
    expect(cartNames(SCOPE)).toEqual([]);
  });

  it('clears the cart when the promotion itself reports the credential is gone', async () => {
    const { promotion } = await promotingGuestWithCart();
    api.getGuestSession.mockRejectedValue(expired());
    await act(async () => promotion.reject(expired()));
    await settle();
    await settle();
    expect(cartNames(SCOPE)).toEqual([]);
  });
});

describe('a late answer cannot restore a revoked credential', () => {
  it('does not put the CSRF token back after revocation', async () => {
    await signedInGuestWithCart();
    const late = deferred<ReturnType<typeof guestSession>>();
    api.getGuestSession.mockReturnValueOnce(late.promise).mockRejectedValue(expired());
    await returnToTab();
    await act(async () => socket.emit('guest.revoked'));
    await settle();
    await act(async () => late.resolve(guestSession('s1')));
    await settle();
    expect(api.setCsrfToken).toHaveBeenLastCalledWith('');
    expect(cartNames(SCOPE)).toEqual([]);
  });
});
