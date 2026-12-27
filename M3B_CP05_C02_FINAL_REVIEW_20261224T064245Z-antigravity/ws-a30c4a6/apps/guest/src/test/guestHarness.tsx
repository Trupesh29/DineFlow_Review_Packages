/**
 * Shared fixtures for guest page behaviour tests. The page, TanStack Query and the cart store are
 * real; each test file replaces only the HTTP client (guestApi) and the Socket.IO transport.
 */
import { DineFlowApiError } from '@dineflow/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { useGuestCartStore } from '../features/cart/cartStore.ts';
import { GuestTablePage } from '../features/guest-access/pages/GuestTablePage.tsx';

export const QR = 'tbl_test';

export const tableFor = (sessionId: string | null) => ({
  restaurantName: 'Ramanam',
  restaurantTagline: 'Authentic South Indian',
  tableNumber: 'T5',
  areaName: 'Main Hall',
  tableStatus: sessionId ? 'OCCUPIED' : 'AVAILABLE',
  hasActiveSession: Boolean(sessionId),
  sessionStatus: sessionId ? 'OPEN' : null,
  canBrowseMenu: true,
  requiresReplacement: false,
  observedSessionId: sessionId,
  taxPolicy: { demoCgstBps: 250, demoSgstBps: 250, taxPolicyLabel: 'Demo' },
});

export const rasam = {
  id: 'm1', restaurantId: 'r1', categoryId: 'c1', categoryName: 'Soups', stationId: 'st', stationName: 'Main Kitchen',
  name: 'Rasam', description: null, basePriceMinor: '16000', pricingStatus: 'FIXED', sourcePriceType: 'FIXED', sortOrder: 1,
  imageKey: null, prepTargetSeconds: 60, dietaryTags: [], allergens: [], available: true, archivedAt: null,
  pricingVersion: 1, version: 1, variants: [], modifierGroups: [],
};

export const menu = {
  restaurantName: 'Ramanam', restaurantTagline: 'Authentic South Indian', tableNumber: 'T5',
  categories: [{ id: 'c1', name: 'Soups', sortOrder: 1 }],
  items: [rasam],
};

export const guestSession = (sessionId: string, status: 'PROVISIONAL' | 'APPROVED' = 'APPROVED') => ({
  status,
  correlationRef: 'REF-1',
  isReplacement: false,
  promotionReady: false,
  expiresAt: '2099-01-01T00:00:00.000Z',
  sessionStatus: 'OPEN',
  observedSessionId: sessionId,
  csrfToken: 'csrf-1',
});

export const serviceRequest = (requestType: string, status = 'OPEN', version = 1) => ({
  id: `req-${requestType}`, restaurantId: 'r1', sessionId: 's1', tableId: 't5', tableNumber: 'T5', areaName: 'Main Hall',
  requestType, status, notes: null, primaryWaiterName: null, createdAt: '2026-01-01T10:00:00.000Z',
  acknowledgedAt: null, completedAt: null, dismissedAt: null, dismissReason: null, version,
});

/** GET /guest/session with no cookie at all. */
export const unauthenticated = () => new DineFlowApiError(401, 'UNAUTHENTICATED', 'Guest session credential is required.');
/** A cookie was sent but it is revoked, expired or belongs to a closed visit. */
export const expired = () => new DineFlowApiError(401, 'SESSION_EXPIRED', 'Guest credential is invalid, expired, or revoked.');

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export function renderGuest(qrId = QR) {
  const qc = new QueryClient();
  const view = render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/guest/table/${qrId}`]}>
        <Routes>
          <Route path="/guest/table/:qrId" element={<GuestTablePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { qc, ...view };
}

/** Let resolved promises, query notifications and effects run. */
export async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 30));
  });
}

export async function addRasam() {
  fireEvent.click(await screen.findByRole('button', { name: 'Customize and add Rasam' }));
  fireEvent.click(await screen.findByRole('button', { name: /Add to order/ }));
}

/** The guest switches away and back (the page revalidates on visibilitychange). */
export async function returnToTab() {
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await settle();
}

export const cartNames = (scopeKey: string) =>
  (useGuestCartStore.getState().cartsByScope[scopeKey] ?? []).map((l) => l.menuItemName);

export function resetGuestStorage() {
  useGuestCartStore.getState().clearAll();
  localStorage.clear();
}
