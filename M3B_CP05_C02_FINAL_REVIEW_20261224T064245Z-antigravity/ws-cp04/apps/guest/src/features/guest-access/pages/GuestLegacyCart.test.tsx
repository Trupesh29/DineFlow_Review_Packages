import '@testing-library/jest-dom/vitest';
import { cleanup, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGuestCartStore } from '../../cart/cartStore.ts';
import {
  cartNames,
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
  setCsrfToken: vi.fn(),
}));
vi.mock('../../../lib/api.ts', () => ({ guestApi: api }));
vi.mock('socket.io-client', () => ({ io: () => ({ on: () => {}, off: () => {}, disconnect: () => {} }) }));

const SCOPE = `${QR}::s1`;
const OTHER = 'tbl_other::s9';
const line = {
  lineKey: 'm1::BASE::::', menuItemId: 'm1', menuItemName: 'Rasam', variantId: null, variantName: null,
  modifierOptionIds: [], modifierNames: [], quantity: 1, unitPriceMinor: '16000', pricingVersion: 1, instructions: null,
};

/** What the previous release left in the browser: no version and no record of who was signed in. */
async function cartFromBeforeTheUpgrade(...scopes: string[]) {
  localStorage.setItem(
    'dineflow-guest-cart-v1',
    JSON.stringify({ state: { cartsByScope: Object.fromEntries(scopes.map((s) => [s, [line]])) }, version: 0 }),
  );
  await useGuestCartStore.persist.rehydrate();
  expect(cartNames(scopes[0]!)).toEqual(['Rasam']);
}

beforeEach(() => {
  resetGuestStorage();
  api.resolvePublicTable.mockResolvedValue(tableFor('s1'));
  api.getPublicMenu.mockResolvedValue(menu);
  api.getGuestSession.mockRejectedValue(unauthenticated());
  api.getGuestOrders.mockResolvedValue({ orders: [] });
  api.getGuestBill.mockReturnValue(new Promise(() => {}));
  api.getGuestServiceRequests.mockResolvedValue({ sessionStatus: 'OPEN', requests: [] });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

async function openPage() {
  const view = renderGuest();
  await waitFor(() => expect(api.getGuestSession).toHaveBeenCalled());
  await settle();
  return view;
}

describe('a cart saved by the previous release', () => {
  it.each([
    ['the cookie has expired and is no longer sent', unauthenticated],
    ['the credential was revoked', expired],
  ])('is dropped on first load when %s', async (_name, error) => {
    api.getGuestSession.mockRejectedValue(error());
    await cartFromBeforeTheUpgrade(SCOPE);
    await openPage();
    expect(cartNames(SCOPE)).toEqual([]);
  });

  it('is kept for a guest who is still signed in, and protected like any other afterwards', async () => {
    api.getGuestSession.mockResolvedValue(guestSession('s1'));
    await cartFromBeforeTheUpgrade(SCOPE);
    await openPage();
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
    api.getGuestSession.mockRejectedValue(unauthenticated());
    await returnToTab();
    expect(cartNames(SCOPE)).toEqual([]);
  });

  it('is dropped for another table too when there is no credential', async () => {
    await cartFromBeforeTheUpgrade(SCOPE, OTHER);
    await openPage();
    expect(cartNames(OTHER)).toEqual([]);
  });

  it('does not make a later first visit lose its cart', async () => {
    await cartFromBeforeTheUpgrade(OTHER);
    await openPage();
    useGuestCartStore.getState().addOrMergeLine(SCOPE, line);
    await returnToTab();
    expect(cartNames(SCOPE)).toEqual(['Rasam']);
    expect(cartNames(OTHER)).toEqual([]);
  });
});
