/** M3-T01 and the browser half of M3-S03: Start Ordering, its lost answers, its tabs and its refusals. */
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DineFlowApiClient, DineFlowApiError } from '@dineflow/api-client';
import { useGuestCartStore } from '../features/cart/cartStore.ts';
import {
  addRasam, cartNames, deferred, expired, guestSession, menu, QR, renderGuest, resetGuestStorage, returnToTab, settle, tableFor, unauthenticated,
} from '../test/guestHarness.tsx';

const api = vi.hoisted(() => ({
  resolvePublicTable: vi.fn(),
  getPublicMenu: vi.fn(),
  getGuestSession: vi.fn(),
  getGuestOrders: vi.fn(),
  getGuestBill: vi.fn(),
  getGuestServiceRequests: vi.fn(),
  quoteGuestOrder: vi.fn(),
  bootstrapGuest: vi.fn(),
  claimGuest: vi.fn(),
  submitGuestOrder: vi.fn(),
  reconcileInitialGuestOrder: vi.fn(),
  recoverGuest: vi.fn(),
  setCsrfToken: vi.fn(),
}));
vi.mock('./api.ts', () => ({ guestApi: api }));
vi.mock('socket.io-client', () => ({ io: () => ({ on: () => {}, off: () => {}, disconnect: () => {} }) }));

const SCOPE = `${QR}::s1`;
const PENDING = 'dineflow-guest-claim-v1';
const held = (sessionId = 's1') => ({ ...tableFor(sessionId), requiresReplacement: true });
const refusal = (status: number, code: string, message = code) => new DineFlowApiError(status, code, message);
const startButton = () => screen.queryByRole('button', { name: 'Start Ordering' });
const start = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Start Ordering' }));
  await settle();
};
/** From now on the server knows this browser. */
const signedIn = () => {
  api.getGuestSession.mockResolvedValue(guestSession('s1'));
  api.resolvePublicTable.mockResolvedValue(held());
  return { csrfToken: 'csrf-1' };
};
const withLocks = async (request: unknown, run: () => Promise<void>) => {
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  try {
    await run();
  } finally {
    delete (navigator as { locks?: unknown }).locks;
  }
};

beforeEach(() => {
  resetGuestStorage();
  api.resolvePublicTable.mockResolvedValue(tableFor('s1'));
  api.getPublicMenu.mockResolvedValue(menu);
  api.getGuestSession.mockRejectedValue(unauthenticated());
  api.getGuestOrders.mockResolvedValue({ orders: [] });
  api.getGuestBill.mockReturnValue(new Promise(() => {}));
  api.getGuestServiceRequests.mockResolvedValue({ sessionStatus: 'OPEN', requests: [] });
  api.quoteGuestOrder.mockResolvedValue({
    items: [{ menuItemId: 'm1', variantId: null, quantity: 1, unitPriceMinor: '16000', lineAmountMinor: '16000', pricingVersion: 1, nameSnapshot: 'Rasam', modifiers: [] }],
    subtotalMinor: '16000', demoCgstBps: 250, demoSgstBps: 250, cgstMinor: '400', sgstMinor: '400', estimatedTotalMinor: '16800',
  });
  api.bootstrapGuest.mockResolvedValueOnce({ csrfToken: 'boot-1' }).mockResolvedValue({ csrfToken: 'boot-2' });
  api.claimGuest.mockImplementation(async () => signedIn());
  api.submitGuestOrder.mockResolvedValue({ id: 'o1' });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Start Ordering', () => {
  it('is never pressed by opening the page, filling the cart or coming back to the tab', async () => {
    renderGuest();
    await addRasam();
    await returnToTab();
    expect(startButton()).toBeInTheDocument();
    expect(api.bootstrapGuest).not.toHaveBeenCalled();
    expect(api.claimGuest).not.toHaveBeenCalled();
  });

  it('signs this browser in, keeps the cart and sends nothing by itself', async () => {
    renderGuest();
    await addRasam();
    await start();
    expect(api.claimGuest.mock.calls).toEqual([[{ qrId: QR, observedSessionId: 's1' }, 'boot-1']]);
    expect(screen.getByText(/Verified table access active/)).toBeInTheDocument();
    expect(startButton()).not.toBeInTheDocument();
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
    expect(localStorage.getItem(PENDING)).toBeNull();
    expect(api.submitGuestOrder).not.toHaveBeenCalled();
    expect(DineFlowApiClient.prototype).not.toHaveProperty('submitInitialGuestOrder');
  });

  it('comes before Submit order in the cart, and the order then uses the ordinary route', async () => {
    renderGuest();
    await addRasam();
    fireEvent.click(await screen.findByRole('button', { name: /View cart/ }));
    expect(screen.queryByRole('button', { name: /Submit order/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Start Ordering' }).at(-1)!);
    await settle();
    const submit = await screen.findByRole('button', { name: /Submit order/ });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await settle();
    expect(api.submitGuestOrder).toHaveBeenCalledTimes(1);
    expect(api.submitGuestOrder.mock.calls[0]![1]).toBe('csrf-1');
    expect(DineFlowApiClient.prototype).not.toHaveProperty('submitInitialGuestOrder');
  });

  it.each([
    ['not open yet', { ...tableFor(null) }],
    ['in checkout', { ...tableFor('s1'), sessionStatus: 'CLOSING' }],
  ])('is not offered while the table is %s, and the menu still is', async (_name, table) => {
    api.resolvePublicTable.mockResolvedValue(table);
    renderGuest();
    expect(await screen.findByText('Rasam')).toBeInTheDocument();
    expect(startButton()).not.toBeInTheDocument();
  });

  it('is replaced by advice to ask the waiter while another phone holds the table', async () => {
    api.resolvePublicTable.mockResolvedValue(held());
    renderGuest();
    expect(await screen.findByText(/Another browser is currently approved.*ask your waiter/)).toBeInTheDocument();
    expect(startButton()).not.toBeInTheDocument();
    expect(await screen.findByText('Rasam')).toBeInTheDocument();
    api.resolvePublicTable.mockResolvedValue(tableFor('s1')); // staff released it
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await settle();
    expect(startButton()).toBeInTheDocument();
  });

  it('explains a refusal and shows the table as it now is', async () => {
    api.claimGuest.mockRejectedValue(refusal(409, 'TABLE_ALREADY_CLAIMED', 'Another device is already ordering for this table.'));
    renderGuest();
    await screen.findByText('Rasam');
    api.resolvePublicTable.mockResolvedValueOnce(tableFor('s1')).mockResolvedValue(held());
    await start();
    expect(screen.getByText('Another device is already ordering for this table.')).toBeInTheDocument();
    expect(localStorage.getItem(PENDING)).toBeNull();
    expect(api.claimGuest).toHaveBeenCalledTimes(1);
  });
});

describe('an answer that was not seen', () => {
  const lose = async () => {
    api.claimGuest.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.resolvePublicTable.mockResolvedValue(held()); // it did arrive: the table is now taken, by this browser
    api.resolvePublicTable.mockResolvedValueOnce(tableFor('s1'));
    const view = renderGuest();
    await start();
    expect(screen.getByText('Failed to fetch')).toBeInTheDocument();
    return view;
  };

  it('is asked for again under the same bootstrap', async () => {
    await lose();
    await start();
    expect(api.claimGuest.mock.calls.map((c) => c[1])).toEqual(['boot-1', 'boot-1']);
    expect(api.bootstrapGuest).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Verified table access active/)).toBeInTheDocument();
  });

  it('can still be asked for after a reload, although the table looks taken', async () => {
    (await lose()).unmount();
    renderGuest();
    await start();
    expect(api.claimGuest.mock.calls.map((c) => c[1])).toEqual(['boot-1', 'boot-1']);
  });

  it('needs no second request when its cookie did arrive', async () => {
    await lose();
    signedIn();
    await start();
    expect(api.claimGuest).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(PENDING)).toBeNull();
  });

  it('survives being asked to wait', async () => {
    await lose();
    api.claimGuest.mockRejectedValueOnce(refusal(429, 'RATE_LIMITED', 'Please wait 20 seconds and try again.'));
    await start();
    expect(screen.getByText(/wait 20 seconds/)).toBeInTheDocument();
    await start();
    expect(api.claimGuest.mock.calls.map((c) => c[1])).toEqual(['boot-1', 'boot-1', 'boot-1']);
  });

  it('does not carry over to the next party', async () => {
    await lose();
    api.resolvePublicTable.mockResolvedValue(held('s2'));
    await returnToTab();
    expect(startButton()).not.toBeInTheDocument();
    expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument();
  });
});

describe('a phone still unverified from before Start Ordering', () => {
  it('gets its access by pressing Start Ordering in the cart, and only then can order', async () => {
    api.getGuestSession.mockResolvedValue(guestSession('s1', 'PROVISIONAL'));
    renderGuest();
    await addRasam();
    fireEvent.click(await screen.findByRole('button', { name: /View cart/ }));
    expect(screen.queryByRole('button', { name: /Submit order/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start Ordering' }));
    await settle();
    expect(api.claimGuest).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: /Submit order/ })).toBeInTheDocument();
    expect(api.submitGuestOrder).not.toHaveBeenCalled();
  });
});

describe('tabs of one browser', () => {
  it('replaces a bootstrap that another tab overwrote, once', async () => {
    api.claimGuest.mockRejectedValueOnce(refusal(403, 'CSRF_INVALID'));
    renderGuest();
    await start();
    expect(api.claimGuest.mock.calls.map((c) => c[1])).toEqual(['boot-1', 'boot-2']);
    expect(screen.getByText(/Verified table access active/)).toBeInTheDocument();
  });

  it('stops after that second attempt', async () => {
    api.claimGuest.mockReset().mockRejectedValue(refusal(403, 'CSRF_INVALID', 'Token mismatch.'));
    renderGuest();
    await start();
    expect(api.claimGuest).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Token mismatch.')).toBeInTheDocument();
    expect(startButton()).toBeEnabled();
  });

  it('uses the access another tab obtained while this one waited for its turn', async () => {
    const turn = deferred<void>();
    const names: string[] = [];
    await withLocks(
      async (name: string, _o: unknown, run: () => unknown) => {
        names.push(name);
        await turn.promise;
        return run();
      },
      async () => {
        renderGuest();
        await start();
        expect(api.bootstrapGuest).not.toHaveBeenCalled();
        signedIn();
        await act(async () => turn.resolve());
        await settle();
        expect(names).toEqual([`dineflow-claim:${SCOPE}`]);
        expect(api.claimGuest).not.toHaveBeenCalled();
        expect(screen.getByText(/Verified table access active/)).toBeInTheDocument();
      },
    );
  });

  it('finds out it is still signed in when another tab renewed the access while it was reading', async () => {
    const orders = deferred<never>();
    api.getGuestOrders.mockReturnValueOnce(orders.promise);
    renderGuest();
    await start();
    await act(async () => orders.reject(refusal(401, 'SESSION_EXPIRED'))); // asked with the token the other tab replaced
    await settle();
    expect(screen.getByText(/Verified table access active/)).toBeInTheDocument();
    expect(screen.queryByText(/Another browser is currently approved/)).not.toBeInTheDocument();
  });

  it('asks once more when another tab renewed the access before this one could read it', async () => {
    api.claimGuest.mockImplementation(async () => {
      signedIn();
      // Both reads that follow a claim still carry the token the other tab has just replaced.
      api.getGuestSession.mockRejectedValueOnce(expired()).mockRejectedValueOnce(expired());
      return { csrfToken: 'csrf-1' };
    });
    renderGuest();
    await start();
    expect(screen.getByText(/Verified table access active/)).toBeInTheDocument();
    expect(api.claimGuest).toHaveBeenCalledTimes(1);
  });

  it('gives up waiting for a tab that never finishes', async () => {
    await withLocks(
      (_n: string, o: { signal: AbortSignal }) => new Promise((_r, reject) => o.signal.addEventListener('abort', () => reject(o.signal.reason))),
      async () => {
        renderGuest();
        const button = await screen.findByRole('button', { name: 'Start Ordering' });
        vi.useFakeTimers();
        try {
          fireEvent.click(button);
          await act(async () => void (await vi.advanceTimersByTimeAsync(15_100)));
        } finally {
          vi.useRealTimers();
        }
        await settle();
        expect(screen.getByText(/in another tab/)).toBeInTheDocument();
        expect(startButton()).toBeEnabled();
        expect(api.claimGuest).not.toHaveBeenCalled();
      },
    );
  });
});

describe('an unanswered first order from before', () => {
  const lines = [{ lineKey: 'k', name: 'Rasam', quantity: 1 }];
  const record = () => JSON.parse(localStorage.getItem(`dineflow-guest-submission-v1:${SCOPE}`) ?? 'null');
  beforeEach(() => {
    localStorage.setItem(
      `dineflow-guest-submission-v1:${SCOPE}`,
      JSON.stringify({ state: 'UNKNOWN', kind: 'INITIAL', sessionId: 's1', key: 'key-1', bootstrapCsrf: 'boot-0', payload: '[]', lines }),
    );
  });

  it('is checked on its own bootstrap before a new one replaces it', async () => {
    api.reconcileInitialGuestOrder.mockImplementation(async () => {
      expect(api.bootstrapGuest).not.toHaveBeenCalled();
      return { outcome: 'NOT_COMMITTED' };
    });
    renderGuest();
    await start();
    expect(api.reconcileInitialGuestOrder).toHaveBeenCalledWith({ observedSessionId: 's1' }, 'boot-0', 'key-1');
    expect(record()).toEqual({ state: 'NOT_RECEIVED' });
    expect(api.claimGuest).toHaveBeenCalledTimes(1);
  });

  it('stops there when that order exists: its own access is used and nothing is claimed', async () => {
    api.reconcileInitialGuestOrder.mockResolvedValue({ outcome: 'COMMITTED', order: { id: 'o9', displayNumber: 'ORD-9', decisionStatus: 'PENDING' } });
    api.recoverGuest.mockImplementation(async () => {
      api.getGuestSession.mockResolvedValue(guestSession('s1', 'PROVISIONAL'));
      return { csrfToken: 'recovered' };
    });
    renderGuest();
    await start();
    expect(record()).toMatchObject({ state: 'CONFIRMED', orderNumber: 'ORD-9' });
    expect(api.bootstrapGuest).not.toHaveBeenCalled();
    expect(api.claimGuest).not.toHaveBeenCalled();
  });

  it('is neither dropped nor skipped when it cannot be checked now', async () => {
    api.reconcileInitialGuestOrder.mockRejectedValue(new TypeError('Failed to fetch'));
    renderGuest();
    await start();
    expect(record()).toMatchObject({ state: 'UNKNOWN', key: 'key-1' });
    expect(api.bootstrapGuest).not.toHaveBeenCalled();
    expect(useGuestCartStore.getState().cartsByScope[SCOPE]).toBeUndefined();
  });
});
