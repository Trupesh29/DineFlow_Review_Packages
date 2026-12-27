import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GuestTablePage } from './GuestTablePage.tsx';

const api = vi.hoisted(() => ({
  resolvePublicTable: vi.fn(),
  getPublicMenu: vi.fn(),
  getGuestSession: vi.fn(),
  setCsrfToken: vi.fn(),
}));
vi.mock('../../../lib/api.ts', () => ({ guestApi: api }));
vi.mock('../../../lib/realtime.ts', () => ({ useGuestRealtime: () => ({ connected: true }) }));

const table = {
  restaurantName: 'Ramanam',
  restaurantTagline: 'Authentic South Indian',
  tableNumber: 'T5',
  areaName: 'Main Hall',
  tableStatus: 'OCCUPIED',
  hasActiveSession: true,
  sessionStatus: 'OPEN',
  canBrowseMenu: true,
  requiresReplacement: false,
  observedSessionId: 's1',
  taxPolicy: { demoCgstBps: 250, demoSgstBps: 250, taxPolicyLabel: 'Demo' },
};
const rasam = {
  id: 'm1', restaurantId: 'r1', categoryId: 'c1', categoryName: 'Soups', stationId: 'st', stationName: 'Main Kitchen',
  name: 'Rasam', description: null, basePriceMinor: '16000', pricingStatus: 'FIXED', sourcePriceType: 'FIXED', sortOrder: 1,
  imageKey: null, prepTargetSeconds: 60, dietaryTags: [], allergens: [], available: true, archivedAt: null,
  pricingVersion: 1, version: 1, variants: [], modifierGroups: [],
};
const menu = {
  restaurantName: 'Ramanam', restaurantTagline: 'Authentic South Indian', tableNumber: 'T5',
  categories: [{ id: 'c1', name: 'Soups', sortOrder: 1 }],
  items: [rasam],
};

function renderPage() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/guest/table/tbl_test']}>
        <Routes>
          <Route path="/guest/table/:qrId" element={<GuestTablePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Guest menu load states', () => {
  beforeEach(() => {
    localStorage.clear();
    api.resolvePublicTable.mockResolvedValue(table);
    api.getGuestSession.mockRejectedValue(Object.assign(new Error('unauthorized'), { status: 401 }));
  });
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('shows the loading state while the menu is requested', async () => {
    api.getPublicMenu.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(await screen.findByText('Loading dishes...')).toBeInTheDocument();
  });

  it('shows an accessible error, not the empty-filter message, when the menu request fails', async () => {
    api.getPublicMenu.mockRejectedValue(Object.assign(new Error('Service unavailable'), { status: 503 }));
    renderPage();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/couldn't load the menu/i);
    expect(screen.queryByText('No dishes match your filter.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry menu' })).toBeInTheDocument();
  });

  it('retries only when the guest asks and then shows the dishes', async () => {
    api.getPublicMenu.mockRejectedValueOnce(Object.assign(new Error('Service unavailable'), { status: 503 })).mockResolvedValue(menu);
    renderPage();
    const retry = await screen.findByRole('button', { name: 'Retry menu' });
    expect(api.getPublicMenu).toHaveBeenCalledTimes(1);
    fireEvent.click(retry);
    expect(await screen.findByText('Rasam')).toBeInTheDocument();
    expect(api.getPublicMenu).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the empty-filter message for a real search with no matches', async () => {
    api.getPublicMenu.mockResolvedValue(menu);
    renderPage();
    await screen.findByText('Rasam');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search menu' }), { target: { value: 'zzz' } });
    expect(screen.getByText('No dishes match your filter.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry menu' })).not.toBeInTheDocument();
  });
});
