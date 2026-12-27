/** CP03-F-01: what staff are told about an order from a phone nobody ever verified, and when POS is suggested. */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DineFlowApiError } from '@dineflow/api-client';
import type { OrderDecisionStatusDto, OrderDto } from '@dineflow/contracts';
import { opsApi } from '../../lib/api.ts';
import { WaiterOrderInboxPanel } from './WaiterOrderInboxPanel.tsx';

const order: OrderDto = {
  id: 'ord-1', restaurantId: 'rest-1', displayNumber: 'ORD-101', sessionId: 'sess-1', tableId: 'tbl-1', tableNumber: 'T1',
  areaName: 'Main Hall', source: 'QR', decisionStatus: 'PENDING', decisionReason: null, submittedByGuestId: 'cred-1',
  guestCredentialStatus: 'PROVISIONAL', guestIsReplacement: false, correlationRef: 'DF-AAAA', submittedByStaffId: null,
  submittedByName: null, decidedByUserId: null, quotedSubtotalMinor: '16000', acceptedSubtotalMinor: null,
  submittedAt: '2026-12-23T12:00:00.000Z', expiresAt: '2026-12-23T12:15:00.000Z', decidedAt: null, version: 1, items: [],
};
const refusal = (code: string, message = code) => new DineFlowApiError(409, code, message);
const REJECT_FIRST = /never verified, so it cannot be accepted\. Reject it first/i;
const ENTER_IN_POS = /you can now enter it in POS/i;
const NOT_IN_POS = /Do not enter it in POS/i;

/** What the server would say about the order right now. */
let truth: OrderDecisionStatusDto;
let reachable: boolean;
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 30))));
const press = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name }));
  await settle();
};
const reject = async () => {
  await press('Reject order');
  fireEvent.change(screen.getByLabelText('Rejection reason'), { target: { value: 'Phone not verified' } });
  await press('Confirm reject');
};

beforeEach(() => {
  [truth, reachable] = ['PENDING', true];
  vi.spyOn(opsApi, 'getStaffOrders').mockImplementation(async (params) => {
    if (!reachable) throw new TypeError('Failed to fetch');
    const now = { ...order, decisionStatus: truth };
    return { orders: params?.status && params.status !== truth ? [] : [now], pendingCount: truth === 'PENDING' ? 1 : 0 };
  });
  vi.spyOn(opsApi, 'acceptStaffOrder').mockRejectedValue(refusal('APPROVED_CREDENTIAL_EXISTS', 'Use explicit device replacement instead.'));
  vi.spyOn(opsApi, 'rejectStaffOrder').mockImplementation(async () => {
    truth = 'REJECTED';
    return { ...order, decisionStatus: 'REJECTED', version: 2 };
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WaiterOrderInboxPanel />
    </QueryClientProvider>,
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('an order from a phone that was never verified', () => {
  it.each(['APPROVED_CREDENTIAL_EXISTS', 'GUEST_CREDENTIAL_INVALID'])('refused with %s: staff are told to reject it first, not to enter it yet', async (code) => {
    vi.mocked(opsApi.acceptStaffOrder).mockRejectedValue(refusal(code));
    await press('Accept order');
    expect(screen.getByText(REJECT_FIRST)).toBeInTheDocument();
    expect(screen.getByText(NOT_IN_POS)).toBeInTheDocument();
    expect(screen.queryByText(ENTER_IN_POS)).not.toBeInTheDocument();
    expect(screen.queryByText(/device replacement/i)).not.toBeInTheDocument();
  });

  it('offers no way to verify the phone, and sends nothing about it', async () => {
    await screen.findByRole('button', { name: 'Accept order' });
    expect(screen.queryByText(/verify|reference|DF-AAAA/i)).not.toBeInTheDocument();
    await press('Accept order');
    expect(opsApi.acceptStaffOrder).toHaveBeenCalledWith('ord-1', { expectedVersion: 1 }, expect.any(String));
  });

  it('suggests POS only once the rejection is on record', async () => {
    await press('Accept order');
    await reject();
    expect(await screen.findByText(ENTER_IN_POS)).toBeInTheDocument();
    expect(screen.queryByText(NOT_IN_POS)).not.toBeInTheDocument();
    await press('Done');
    expect(screen.queryByText(ENTER_IN_POS)).not.toBeInTheDocument();
  });

  it('whose rejection got no answer: waits for the server before suggesting anything', async () => {
    vi.mocked(opsApi.rejectStaffOrder).mockImplementation(async () => {
      truth = 'REJECTED'; // it did arrive
      reachable = false;
      throw new TypeError('Failed to fetch');
    });
    await press('Accept order');
    await reject();
    expect(screen.queryByText(ENTER_IN_POS)).not.toBeInTheDocument();
    expect(screen.getByText(NOT_IN_POS)).toBeInTheDocument();
    reachable = true;
    await press('Refresh');
    expect(await screen.findByText(ENTER_IN_POS)).toBeInTheDocument();
  });

  it('that expired meanwhile: says so, and only then suggests POS', async () => {
    await press('Accept order');
    truth = 'EXPIRED';
    vi.mocked(opsApi.rejectStaffOrder).mockRejectedValue(refusal('ORDER_EXPIRED', 'This order has already expired.'));
    await reject();
    expect(await screen.findByText(/ORD-101 .*has expired/i)).toBeInTheDocument();
    expect(screen.getByText(ENTER_IN_POS)).toBeInTheDocument();
  });

  it('that a colleague accepted after all: warns against entering it again', async () => {
    await press('Accept order');
    truth = 'ACCEPTED';
    vi.mocked(opsApi.rejectStaffOrder).mockRejectedValue(refusal('ORDER_ALREADY_DECIDED', 'Order is already accepted.'));
    await reject();
    expect(await screen.findByText(/was accepted.*Do not enter it in POS/i)).toBeInTheDocument();
    expect(screen.queryByText(ENTER_IN_POS)).not.toBeInTheDocument();
  });

  it('is not what an ordinary refusal means', async () => {
    vi.mocked(opsApi.acceptStaffOrder).mockRejectedValue(refusal('PRICE_CHANGED', 'Price changed.'));
    await press('Accept order');
    expect(screen.getByText('Price changed.')).toBeInTheDocument();
    expect(screen.queryByText(REJECT_FIRST)).not.toBeInTheDocument();
  });
});
