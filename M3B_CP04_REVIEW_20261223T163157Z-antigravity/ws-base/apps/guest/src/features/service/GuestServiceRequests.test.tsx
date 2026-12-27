import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deferred,
  expired,
  guestSession,
  menu,
  renderGuest,
  resetGuestStorage,
  serviceRequest,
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
  createGuestServiceRequest: vi.fn(),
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
vi.mock('../../lib/api.ts', () => ({ guestApi: api }));
vi.mock('socket.io-client', () => ({ io: socket.io }));

type List = { sessionStatus: string; requests: ReturnType<typeof serviceRequest>[] };
const list = (...requests: ReturnType<typeof serviceRequest>[]): List => ({ sessionStatus: 'OPEN', requests });
const water = serviceRequest('WATER');

/** Opens the Service tab while the first list read is still on its way. */
async function openServiceWhileLoading() {
  const first = deferred<List>();
  api.getGuestServiceRequests.mockReturnValueOnce(first.promise);
  const view = renderGuest();
  await waitFor(() => expect(api.getGuestServiceRequests).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: 'Service' }));
  await screen.findByText('Loading requests...');
  return { ...view, first };
}

const waterButton = () =>
  within(screen.getByText('Request water').closest('div')!.parentElement!).getByRole('button');

async function requestWater() {
  fireEvent.click(waterButton());
  await settle();
}

beforeEach(() => {
  resetGuestStorage();
  socket.handlers.clear();
  api.resolvePublicTable.mockResolvedValue(tableFor('s1'));
  api.getPublicMenu.mockResolvedValue(menu);
  api.getGuestSession.mockResolvedValue(guestSession('s1'));
  api.getGuestOrders.mockResolvedValue({ orders: [] });
  api.getGuestBill.mockReturnValue(new Promise(() => {}));
  api.getGuestServiceRequests.mockResolvedValue(list(water));
  api.createGuestServiceRequest.mockResolvedValue(water);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('a submitted service request is visible without another live event', () => {
  it('re-reads after submitting while the first load is in flight, and ignores the older answer', async () => {
    const { first } = await openServiceWhileLoading();
    await requestWater();
    expect(api.getGuestServiceRequests).toHaveBeenCalledTimes(2);
    await act(async () => first.resolve(list()));
    await settle();
    expect(screen.getByText('Requested')).toBeInTheDocument();
    expect(waterButton()).toHaveTextContent('Active');
    expect(api.createGuestServiceRequest).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['is slow', () => new Promise<List>(() => {})],
    ['fails', () => Promise.reject(new Error('network'))],
  ])('shows the created request even when the follow-up read %s', async (_name, followUp) => {
    await openServiceWhileLoading();
    api.getGuestServiceRequests.mockImplementation(followUp);
    await requestWater();
    expect(screen.getByText('Requested')).toBeInTheDocument();
    expect(waterButton()).toHaveTextContent('Active');
  });

  it('shows the already-active request after a duplicate rejection during the first load', async () => {
    const { DineFlowApiError } = await import('@dineflow/api-client');
    api.createGuestServiceRequest.mockRejectedValue(
      new DineFlowApiError(409, 'DUPLICATE_REQUEST', 'A water request is already active for your table.'),
    );
    await openServiceWhileLoading();
    await requestWater();
    expect(screen.getByText('Requested')).toBeInTheDocument();
    expect(screen.getByText('A water request is already active for your table.')).toBeInTheDocument();
  });

  it('sends one request for a double click', async () => {
    const created = deferred<typeof water>();
    api.createGuestServiceRequest.mockReturnValue(created.promise);
    await openServiceWhileLoading();
    fireEvent.click(waterButton());
    await settle();
    fireEvent.click(waterButton());
    await settle();
    expect(api.createGuestServiceRequest).toHaveBeenCalledTimes(1);
  });

  it('does not move an acknowledged request back when the submit answer arrives late', async () => {
    const created = deferred<typeof water>();
    api.createGuestServiceRequest.mockReturnValue(created.promise);
    api.getGuestServiceRequests.mockResolvedValue(list());
    renderGuest();
    await waitFor(() => expect(api.getGuestServiceRequests).toHaveBeenCalled());
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Service' }));
    await requestWater();
    api.getGuestServiceRequests.mockResolvedValue(list(serviceRequest('WATER', 'ACKNOWLEDGED', 2)));
    await act(async () => socket.emit('df:invalidation', { type: 'service.request.acknowledged' }));
    await settle();
    api.getGuestServiceRequests.mockReturnValue(new Promise(() => {}));
    await act(async () => created.resolve(water));
    await settle();
    expect(screen.getByText('Acknowledged')).toBeInTheDocument();
    expect(screen.queryByText('Requested')).not.toBeInTheDocument();
  });

  it('lists a bill requested from the Bill tab while the first load is in flight', async () => {
    const bill = serviceRequest('BILL');
    api.createGuestServiceRequest.mockResolvedValue(bill);
    api.getGuestBill.mockResolvedValue({
      billId: 'b1', sessionId: 's1', sessionStatus: 'OPEN', tableNumber: 'T5', areaName: 'Main Hall',
      status: 'DRAFT', items: [], subtotalMinor: '0', adjustmentMinor: '0', cgstMinor: '0', sgstMinor: '0',
      totalMinor: '0', cgstBps: 250, sgstBps: 250, revisionNumber: null, receiptAvailable: false,
      nonFiscalNotice: 'Demo',
    });
    const first = deferred<List>();
    api.getGuestServiceRequests.mockReturnValueOnce(first.promise).mockResolvedValue(list(bill));
    renderGuest();
    await waitFor(() => expect(api.getGuestServiceRequests).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Bill' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Request bill' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Service' }));
    expect(screen.getByText('Requested')).toBeInTheDocument();
    expect(api.getGuestServiceRequests).toHaveBeenCalledTimes(2);
  });

  it('does not write the request back after the credential was revoked', async () => {
    const created = deferred<typeof water>();
    api.createGuestServiceRequest.mockReturnValue(created.promise);
    api.getGuestServiceRequests.mockResolvedValue(list());
    const { qc } = renderGuest();
    await waitFor(() => expect(api.getGuestServiceRequests).toHaveBeenCalled());
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Service' }));
    fireEvent.click(waterButton());
    api.getGuestSession.mockRejectedValue(expired());
    await act(async () => socket.emit('guest.revoked'));
    await settle();
    await act(async () => created.resolve(water));
    await settle();
    expect(qc.getQueryData(['guest', 'service-requests', 's1'])).toBeUndefined();
  });
});

describe('live updates that arrive during the first load are not lost', () => {
  it.each([
    ['a service event', () => socket.emit('df:invalidation', { type: 'service.request.acknowledged' })],
    ['a reconnect', () => socket.emit('connect')],
  ])('re-reads after %s', async (_name, signal) => {
    const { first } = await openServiceWhileLoading();
    api.getGuestServiceRequests.mockResolvedValue(list(serviceRequest('WATER', 'ACKNOWLEDGED', 2)));
    await act(async () => signal());
    await settle();
    await act(async () => first.resolve(list(water)));
    await settle();
    expect(screen.getByText('Acknowledged')).toBeInTheDocument();
  });
});
