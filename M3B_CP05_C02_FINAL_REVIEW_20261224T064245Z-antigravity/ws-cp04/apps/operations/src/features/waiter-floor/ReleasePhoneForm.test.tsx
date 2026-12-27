/** M3B CP04: releasing the ordering phone from the floor. D-A, D-D, CP04-ADD-02, M3-I-ACC-07 (staff half). */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DineFlowApiError } from '@dineflow/api-client';
import { WaiterFloorPanel } from './WaiterFloorPanel.tsx';

const api = vi.hoisted(() => ({
  getStaffFloor: vi.fn(),
  getStaffOrders: vi.fn(),
  getStaffSessionDetail: vi.fn(),
  revokeGuestCredential: vi.fn(),
}));
const user = vi.hoisted(() => ({ id: 'w1', permissions: ['orders:confirm'] as string[] }));
vi.mock('../../lib/api.ts', () => ({ opsApi: api }));
vi.mock('../auth/context/AuthContext.tsx', () => ({ useAuth: () => ({ user }) }));

const FUTURE = '2099-01-01T00:00:00.000Z';
const phone = (id: string, over = {}) => ({
  id, status: 'APPROVED', correlationRef: 'DF-AAAA', isReplacement: false, promotionPending: false, expiresAt: FUTURE, approvedAt: '2026-01-01T00:00:00.000Z', revokedAt: null, version: 3, ...over,
});
const floor = (guestAccessStatus: string, status = 'OPEN') => ({
  restaurantName: 'Ramanam',
  areas: [{ id: 'a1', restaurantId: 'r1', name: 'Main Hall', sortOrder: 1, active: true, version: 1 }],
  waiters: [{ id: 'w1', name: 'Rahul' }],
  counts: { available: 0, occupied: 1, cleaning: 0, disabled: 0 },
  tables: [{
    id: 't5', areaId: 'a1', areaName: 'Main Hall', tableNumber: 'T5', capacity: 4, operationalStatus: 'OCCUPIED', active: true, gridX: null, gridY: null, version: 2,
    activeSession: { id: 's1', guestCount: 2, status, openedAt: '2026-01-01T00:00:00.000Z', primaryWaiterId: 'w1', primaryWaiterName: 'Rahul', guestAccessStatus, pendingPromotionReady: false, version: 1 },
  }],
});
const order = (displayNumber: string, decisionStatus = 'PENDING') => ({
  id: displayNumber, sessionId: 's1', displayNumber, decisionStatus, source: 'QR', version: 1, acceptedSubtotalMinor: null, items: [{ id: `${displayNumber}-1`, quantity: 2, nameSnapshot: 'Rasam' }],
});
const detail = (...guestCredentials: unknown[]) => ({ id: 's1', status: 'OPEN', guestCredentials });
const refusal = (status: number, code: string, message = code) => new DineFlowApiError(status, code, message);
const lost = () => new TypeError('Failed to fetch');

const onOpenOrders = vi.fn();
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WaiterFloorPanel onOpenOrders={onOpenOrders} />
    </QueryClientProvider>,
  );
const button = (name: string) => screen.queryByRole('button', { name });
const reason = () => screen.getByLabelText('Reason (staff only)');
async function openForm() {
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Release phone' }));
  await screen.findByLabelText('Reason (staff only)');
}
async function confirm(text = 'Guest changed phone') {
  fireEvent.change(reason(), { target: { value: text } });
  fireEvent.click(button('Confirm release')!);
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
}

beforeEach(() => {
  user.permissions = ['orders:confirm'];
  api.getStaffFloor.mockResolvedValue(floor('APPROVED'));
  api.getStaffOrders.mockResolvedValue({ orders: [], pendingCount: 0 });
  api.getStaffSessionDetail.mockResolvedValue(detail(phone('c1')));
  api.revokeGuestCredential.mockResolvedValue(detail());
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('guest access on the floor', () => {
  it('tells an expired phone apart from one that was never there', async () => {
    api.getStaffFloor.mockResolvedValue(floor('EXPIRED'));
    const view = show();
    expect(await screen.findByText('Phone expired, waiting for release')).toBeInTheDocument();
    expect(screen.getByText(/No phone can order until staff release it/)).toBeInTheDocument();
    expect(button('Release phone')).toBeInTheDocument();
    view.unmount();
    api.getStaffFloor.mockResolvedValue(floor('NONE'));
    show();
    expect(await screen.findByText('Not yet verified')).toBeInTheDocument();
    expect(button('Release phone')).not.toBeInTheDocument();
  });

  it('offers release only to staff who may confirm orders', async () => {
    user.permissions = ['billing:read'];
    show();
    expect(await screen.findByText('Ordering phone active')).toBeInTheDocument();
    expect(button('Release phone')).not.toBeInTheDocument();
  });
});

describe('the release form', () => {
  it('needs a reason, sends exactly the phone shown, once, and gives the keyboard back', async () => {
    let finish!: (v: unknown) => void;
    api.revokeGuestCredential.mockReturnValue(new Promise((r) => (finish = r)));
    await openForm();
    expect(reason()).toHaveFocus();
    for (const text of ['', ' ', 'x', ' x ']) {
      fireEvent.change(reason(), { target: { value: text } });
      expect(button('Confirm release')).toBeDisabled();
      fireEvent.submit(reason().closest('form')!);
    }
    expect(api.revokeGuestCredential).not.toHaveBeenCalled();
    await confirm('  Guest changed phone  ');
    expect(button('Releasing...')).toBeDisabled();
    fireEvent.submit(reason().closest('form')!);
    fireEvent.keyDown(reason(), { key: 'Escape' });
    expect(api.revokeGuestCredential.mock.calls).toEqual([['s1', { credentialId: 'c1', reason: 'Guest changed phone', expectedVersion: 3 }]]);
    await act(async () => finish(detail()));
    expect(await screen.findByText(/Phone released from Table T5\. Another phone can now press Start Ordering/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Reason (staff only)')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Table T5' })).toHaveFocus());
  });

  it('closes on Escape or Keep phone without sending anything and returns to the button', async () => {
    await openForm();
    fireEvent.keyDown(reason(), { key: 'Escape' });
    await waitFor(() => expect(button('Release phone')).toHaveFocus());
    fireEvent.click(button('Release phone')!);
    fireEvent.click(await screen.findByRole('button', { name: 'Keep phone' }));
    await waitFor(() => expect(button('Release phone')).toHaveFocus());
    expect(api.revokeGuestCredential).not.toHaveBeenCalled();
  });

  it('D-D: lists the waiting orders, decides none of them, and leads to Orders', async () => {
    api.getStaffOrders.mockResolvedValue({ orders: [order('ORD-1'), order('ORD-2'), order('ORD-3', 'EXPIRED')], pendingCount: 2 });
    await openForm();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['ORD-1 · 2 × Rasam', 'ORD-2 · 2 × Rasam']);
    expect(screen.getByText(/does not accept or reject them/)).toBeInTheDocument();
    fireEvent.click(button('Open Orders')!);
    expect(onOpenOrders).toHaveBeenCalledTimes(1);
    expect(api.revokeGuestCredential).not.toHaveBeenCalled();
  });

  it('D-A: warns during checkout, and says the same afterwards', async () => {
    api.getStaffFloor.mockResolvedValue(floor('APPROVED', 'CLOSING'));
    await openForm();
    expect(screen.getByText(/in checkout\. No phone can sign in again/)).toBeInTheDocument();
    await confirm();
    expect(screen.getByText(/No phone can sign in again for this visit/)).toBeInTheDocument();
  });

  it('gives no such warning while the visit is open', async () => {
    await openForm();
    expect(screen.queryByText(/No phone can sign in again/)).not.toBeInTheDocument();
  });

  it('has nothing to release when the phone is already gone', async () => {
    api.getStaffSessionDetail.mockResolvedValue(detail(phone('c1', { status: 'REVOKED', revokedAt: FUTURE }), phone('c2', { status: 'PROVISIONAL', approvedAt: null })));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Release phone' }));
    expect(await screen.findByText('No phone is ordering for this table.')).toBeInTheDocument();
    expect(button('Confirm release')).not.toBeInTheDocument();
  });
});

describe('when the phone shown is not the phone that is there', () => {
  it('CP04-ADD-02: the same phone changed: shows it as it is now and asks again', async () => {
    api.revokeGuestCredential.mockRejectedValueOnce(refusal(409, 'STALE_VERSION')).mockResolvedValue(detail());
    await openForm();
    api.getStaffSessionDetail.mockResolvedValue(detail(phone('c1', { status: 'EXPIRED', version: 4 })));
    await confirm();
    expect(screen.getByText(/changed since you opened this\. Check it and confirm again/)).toBeInTheDocument();
    expect(screen.getByText(/access has expired, and it still blocks the table/)).toBeInTheDocument();
    expect(api.revokeGuestCredential).toHaveBeenCalledTimes(1);
    expect(reason()).toHaveValue('Guest changed phone');
    await confirm();
    expect(api.revokeGuestCredential.mock.calls[1]![1]).toMatchObject({ credentialId: 'c1', expectedVersion: 4 });
  });

  it('expired by the clock alone, with nothing recorded: the release simply goes through', async () => {
    api.getStaffSessionDetail.mockResolvedValue(detail(phone('c1', { expiresAt: '2026-01-01T00:00:00.000Z' })));
    await openForm();
    expect(screen.getByText(/access has expired, and it still blocks the table/)).toBeInTheDocument();
    await confirm();
    expect(screen.getByText(/Phone released from Table T5/)).toBeInTheDocument();
  });

  it('another phone took over: nothing is released and the form closes', async () => {
    api.revokeGuestCredential.mockRejectedValue(refusal(409, 'STALE_VERSION'));
    await openForm();
    // Released by a colleague, and a new phone signed in since.
    api.getStaffSessionDetail.mockResolvedValue(detail(phone('c2'), phone('c1', { status: 'REVOKED', revokedAt: FUTURE, version: 4 })));
    await confirm();
    expect(screen.getByText('This phone no longer has access to Table T5.')).toBeInTheDocument();
    expect(api.revokeGuestCredential).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Reason (staff only)')).not.toBeInTheDocument();
  });

  it('never sends a phone other than the one shown, even if the floor changes underneath', async () => {
    await openForm();
    api.getStaffSessionDetail.mockResolvedValue(detail(phone('c2')));
    window.dispatchEvent(new Event('focus'));
    await confirm();
    expect(api.revokeGuestCredential.mock.calls.map((c) => c[1].credentialId)).toEqual(['c1']);
  });
});

describe('when the answer is lost', () => {
  it('finds out that the release went through', async () => {
    api.revokeGuestCredential.mockRejectedValue(lost());
    await openForm();
    api.getStaffSessionDetail.mockResolvedValue(detail(phone('c1', { status: 'REVOKED', revokedAt: FUTURE, version: 4 })));
    await confirm();
    expect(screen.getByText('This phone no longer has access to Table T5.')).toBeInTheDocument();
    expect(api.revokeGuestCredential).toHaveBeenCalledTimes(1);
  });

  it('says so when it did not, and lets staff try again', async () => {
    api.revokeGuestCredential.mockRejectedValueOnce(lost()).mockResolvedValue(detail());
    await openForm();
    await confirm();
    expect(screen.getByText('The phone was not released. Please try again.')).toBeInTheDocument();
    await confirm();
    expect(screen.getByText(/Phone released from Table T5/)).toBeInTheDocument();
  });

  it('claims nothing while the server cannot be reached', async () => {
    api.revokeGuestCredential.mockRejectedValue(lost());
    await openForm();
    api.getStaffSessionDetail.mockRejectedValue(lost());
    await confirm();
    expect(screen.getByText(/could not confirm whether the phone was released/)).toBeInTheDocument();
    expect(button('Confirm release')).toBeEnabled();
  });
});
