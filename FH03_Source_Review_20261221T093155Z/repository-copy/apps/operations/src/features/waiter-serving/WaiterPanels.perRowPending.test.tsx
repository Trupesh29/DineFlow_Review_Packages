import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrderDto, ReadyItemDto, ServiceRequestDto } from '@dineflow/contracts';
import { opsApi } from '../../lib/api.ts';
import { WaiterOrderInboxPanel } from '../waiter-orders/WaiterOrderInboxPanel.tsx';
import { WaiterRequestsPanel } from '../waiter-requests/WaiterRequestsPanel.tsx';
import { WaiterServingPanel } from './WaiterServingPanel.tsx';

function renderWithQueryClient(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Waiter per-row pending isolation', () => {
  it('disables only the active ready item when Mark served is in flight', async () => {
    const readyItems: ReadyItemDto[] = [
      {
        id: 'task-1',
        restaurantId: 'rest-1',
        orderId: 'ord-1',
        orderItemId: 'oi-1',
        sessionId: 'sess-1',
        tableId: 'tbl-1',
        tableNumber: 'T1',
        areaName: 'Main Hall',
        orderDisplayNumber: 'ORD-001',
        stationId: 'st-1',
        stationName: 'Dosa',
        primaryWaiterName: 'Rahul Verma',
        dishName: 'Masala Dosa',
        variantName: null,
        modifiers: [],
        quantity: 1,
        instructions: null,
        readyAt: '2026-12-17T12:00:00.000Z',
        version: 2,
      },
      {
        id: 'task-2',
        restaurantId: 'rest-1',
        orderId: 'ord-2',
        orderItemId: 'oi-2',
        sessionId: 'sess-2',
        tableId: 'tbl-2',
        tableNumber: 'T2',
        areaName: 'Main Hall',
        orderDisplayNumber: 'ORD-002',
        stationId: 'st-2',
        stationName: 'Beverages',
        primaryWaiterName: 'Rahul Verma',
        dishName: 'Filter Coffee',
        variantName: null,
        modifiers: [],
        quantity: 1,
        instructions: null,
        readyAt: '2026-12-17T12:01:00.000Z',
        version: 2,
      },
    ];

    let resolveFirstServe!: (v: { id: string; servedAt: string; version: number }) => void;
    const firstServePromise = new Promise<{ id: string; servedAt: string; version: number }>((resolve) => {
      resolveFirstServe = resolve;
    });

    vi.spyOn(opsApi, 'getReadyItems').mockResolvedValue({ items: readyItems });
    vi.spyOn(opsApi, 'serveReadyItem').mockImplementation(() => firstServePromise);

    renderWithQueryClient(<WaiterServingPanel />);

    const serveButtons = await screen.findAllByRole('button', { name: 'Mark served' });
    expect(serveButtons).toHaveLength(2);

    fireEvent.click(serveButtons[0]!);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Serving...' })).toBeDisabled();
    });
    const remainingServe = screen.getByRole('button', { name: 'Mark served' });
    expect(remainingServe).not.toBeDisabled();

    resolveFirstServe({ id: 'task-1', servedAt: '2026-12-17T12:02:00.000Z', version: 3 });
    await waitFor(() => {
      expect(screen.getByText('Dish marked as served.')).toBeInTheDocument();
    });
  });

  it('disables only the clicked service request row when Acknowledge is in flight', async () => {
    const requests: ServiceRequestDto[] = [
      {
        id: 'req-1',
        restaurantId: 'rest-1',
        sessionId: 'sess-1',
        tableId: 'tbl-1',
        tableNumber: 'T1',
        areaName: 'Main Hall',
        primaryWaiterName: 'Rahul Verma',
        requestType: 'WATER',
        status: 'OPEN',
        notes: null,
        dismissReason: null,
        createdAt: '2026-12-17T12:00:00.000Z',
        acknowledgedAt: null,
        completedAt: null,
        dismissedAt: null,
        version: 1,
      },
      {
        id: 'req-2',
        restaurantId: 'rest-1',
        sessionId: 'sess-3',
        tableId: 'tbl-3',
        tableNumber: 'T3',
        areaName: 'Main Hall',
        primaryWaiterName: 'Rahul Verma',
        requestType: 'NAPKINS',
        status: 'OPEN',
        notes: null,
        dismissReason: null,
        createdAt: '2026-12-17T12:01:00.000Z',
        acknowledgedAt: null,
        completedAt: null,
        dismissedAt: null,
        version: 1,
      },
    ];

    let resolveAck!: (v: ServiceRequestDto) => void;
    const ackPromise = new Promise<ServiceRequestDto>((resolve) => {
      resolveAck = resolve;
    });

    vi.spyOn(opsApi, 'getStaffServiceRequests').mockResolvedValue({ requests });
    vi.spyOn(opsApi, 'acknowledgeServiceRequest').mockImplementation(() => ackPromise);

    renderWithQueryClient(<WaiterRequestsPanel />);

    const ackButtons = await screen.findAllByRole('button', { name: 'Acknowledge' });
    const completeButtons = screen.getAllByRole('button', { name: 'Complete' });
    expect(ackButtons).toHaveLength(2);

    fireEvent.click(ackButtons[0]!);

    await waitFor(() => {
      expect(ackButtons[0]).toBeDisabled();
      expect(completeButtons[0]).toBeDisabled();
    });
    expect(ackButtons[1]).not.toBeDisabled();
    expect(completeButtons[1]).not.toBeDisabled();

    resolveAck({ ...requests[0]!, status: 'ACKNOWLEDGED', version: 2 });
    await waitFor(() => {
      expect(screen.getByText('Service request acknowledged.')).toBeInTheDocument();
    });
  });

  it('disables only the active incoming order card when Accept order is in flight', async () => {
    const baseOrder: OrderDto = {
      id: 'ord-1',
      restaurantId: 'rest-1',
      displayNumber: 'ORD-101',
      sessionId: 'sess-1',
      tableId: 'tbl-1',
      tableNumber: 'T1',
      areaName: 'Main Hall',
      source: 'QR',
      decisionStatus: 'PENDING',
      decisionReason: null,
      submittedByGuestId: null,
      guestCredentialStatus: 'APPROVED',
      guestIsReplacement: false,
      correlationRef: null,
      submittedByStaffId: null,
      submittedByName: null,
      decidedByUserId: null,
      quotedSubtotalMinor: '17000',
      acceptedSubtotalMinor: null,
      submittedAt: '2026-12-17T12:00:00.000Z',
      expiresAt: '2026-12-17T12:15:00.000Z',
      decidedAt: null,
      version: 1,
      items: [],
    };
    const orders: OrderDto[] = [
      baseOrder,
      { ...baseOrder, id: 'ord-2', displayNumber: 'ORD-102', sessionId: 'sess-2', tableId: 'tbl-2', tableNumber: 'T2' },
    ];

    let resolveAccept!: (v: OrderDto) => void;
    const acceptPromise = new Promise<OrderDto>((resolve) => {
      resolveAccept = resolve;
    });

    let reads = 0;
    let resolveRefresh!: (value: { orders: OrderDto[]; pendingCount: number }) => void;
    const heldRefresh = new Promise<{ orders: OrderDto[]; pendingCount: number }>((resolve) => { resolveRefresh = resolve; });
    vi.spyOn(opsApi, 'getStaffOrders').mockImplementation(() => {
      reads += 1;
      if (reads === 1) return Promise.resolve({ orders, pendingCount: 2 });
      return heldRefresh; // hold the post-accept refetch at a controlled barrier
    });
    vi.spyOn(opsApi, 'acceptStaffOrder').mockImplementation(() => acceptPromise);

    renderWithQueryClient(<WaiterOrderInboxPanel />);

    const acceptButtons = await screen.findAllByRole('button', { name: 'Accept order' });
    expect(acceptButtons).toHaveLength(2);

    fireEvent.click(acceptButtons[0]!);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Confirming...' })).toBeDisabled();
    });
    expect(screen.getByRole('button', { name: 'Accept order' })).not.toBeDisabled();

    resolveAccept({ ...baseOrder, decisionStatus: 'ACCEPTED', version: 2 });
    await waitFor(() => {
      expect(screen.getByText(/Order ORD-101 for Table T1 accepted/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('ORD-101')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pending (1)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept order' })).not.toBeDisabled();
    resolveRefresh({ orders: [orders[1]!, { ...baseOrder, id: 'ord-6', displayNumber: 'ORD-106', tableNumber: 'T6' }], pendingCount: 2 });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pending (2)' })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: 'Accept order' })).toHaveLength(2);
      expect(screen.getByText(/ORD-106/)).toBeInTheDocument();
    });
  });
});
