/** R04-I-01, staff POS: an order whose answer was lost is settled before anything else is sent for that table. */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DineFlowApiError } from '@dineflow/api-client';
import { opsApi } from '../../lib/api.ts';
import { WaiterPosPanel } from './WaiterPosPanel.tsx';

const staff = vi.hoisted(() => ({ id: 'w1' }));
vi.mock('../auth/context/AuthContext.tsx', () => ({ useAuth: () => ({ user: staff }) }));

const item = (id: string, name: string) => ({
  id, name, categoryId: 'c1', categoryName: 'Tiffin', basePriceMinor: '13000', pricingStatus: 'FIXED',
  available: true, pricingVersion: 1, variants: [], modifierGroups: [],
});
const floor = {
  tables: ['1', '2'].map((n) => ({ id: `t${n}`, tableNumber: `T${n}`, areaName: 'Main Hall', activeSession: { id: `s${n}`, status: 'OPEN' } })),
};
const lost = () => new TypeError('Failed to fetch');
const order = { id: 'o1', displayNumber: 'ORD-7', tableNumber: 'T1' };

let send: ReturnType<typeof vi.fn>;
let check: ReturnType<typeof vi.fn>;
type Sent = [string, { items: Array<{ quantity: number }> }, string];
const sent = () => send.mock.calls as unknown as Sent[];

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <WaiterPosPanel initialSessionId="s1" />
    </QueryClientProvider>,
  );
}
const click = async (name: string | RegExp) => {
  fireEvent.click(await screen.findByRole('button', { name }));
  await act(async () => new Promise((r) => setTimeout(r, 20)));
};
const sendButton = () => screen.queryByRole('button', { name: /Confirm & send to kitchen/ });
async function submit() {
  const button = await screen.findByRole('button', { name: /Confirm & send to kitchen/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await act(async () => new Promise((r) => setTimeout(r, 20)));
}
const addDosa = () => click('Add Plain Dosa to POS order');
const table = async (session: string) => {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: session } });
};

beforeEach(() => {
  localStorage.clear();
  staff.id = 'w1';
  vi.spyOn(opsApi, 'getStaffFloor').mockResolvedValue(floor as never);
  vi.spyOn(opsApi, 'getStaffMenu').mockResolvedValue({
    restaurantName: 'Ramanam', categories: [], items: [item('m1', 'Plain Dosa'), item('m2', 'Vada')],
  } as never);
  vi.spyOn(opsApi, 'quoteStaffPosOrder').mockImplementation(async (_s, input) => ({
    items: input.items.map(() => ({ lineAmountMinor: '13000' })), subtotalMinor: '13000', estimatedTotalMinor: '13650',
  }) as never);
  send = vi.fn().mockRejectedValueOnce(lost()).mockResolvedValue(order);
  check = vi.fn().mockResolvedValue({ outcome: 'COMMITTED', order });
  vi.spyOn(opsApi, 'createStaffPosOrder').mockImplementation(send as never);
  vi.spyOn(opsApi, 'reconcileStaffPosOrder').mockImplementation(check as never);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function loseOneDosa() {
  const view = mount();
  await addDosa();
  await submit();
  return view;
}

describe('staff POS after a lost answer', () => {
  it('repeats the same request while the order is unchanged', async () => {
    await loseOneDosa();
    await submit();
    expect(sent()[1]![2]).toBe(sent()[0]![2]);
  });

  it('will not send a changed order until the earlier one is checked, then asks about the rest', async () => {
    await loseOneDosa();
    await click('+');
    expect(sendButton()).toBeDisabled();
    await click('Check earlier order');
    expect(check).toHaveBeenCalledWith('s1', sent()[0]![2]);
    expect(screen.getByText(/ORD-7 was received/)).toBeInTheDocument();
    expect(screen.getByText('1 × Plain Dosa')).toBeInTheDocument(); // the order panel keeps only the extra one
    expect(sendButton()).toBeDisabled();
    await click('Send these too');
    await submit();
    expect(sent()[1]![1].items.map((i) => i.quantity)).toEqual([1]);
    expect(sent()[1]![2]).not.toBe(sent()[0]![2]);
  });

  it('remembers the unanswered order after leaving the panel', async () => {
    const view = await loseOneDosa();
    view.unmount();
    mount();
    await addDosa();
    await click('+');
    expect(screen.getByText(/was not confirmed/)).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
  });

  it('remembers it per table', async () => {
    await loseOneDosa();
    await table('s2');
    expect(screen.queryByText(/was not confirmed/)).not.toBeInTheDocument();
    await table('s1');
    expect(screen.getByText(/was not confirmed/)).toBeInTheDocument();
  });

  it('sends freely once the server says it never arrived', async () => {
    check.mockResolvedValue({ outcome: 'NOT_COMMITTED' });
    await loseOneDosa();
    await click('+');
    await click('Check earlier order');
    expect(screen.getByText(/was not received/)).toBeInTheDocument();
    await submit();
    expect(sent()[1]![1].items.map((i) => i.quantity)).toEqual([2]);
    expect(sent()[1]![2]).not.toBe(sent()[0]![2]);
  });

  it('does not let another staff member settle it under their own name', async () => {
    const view = await loseOneDosa();
    view.unmount();
    staff.id = 'w2';
    mount();
    await addDosa();
    expect(screen.queryByRole('button', { name: 'Check earlier order' })).not.toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
    await click('I have checked the order list');
    expect(sendButton()).toBeInTheDocument();
    expect(check).not.toHaveBeenCalled();
  });

  it('forgets a plainly refused order', async () => {
    send.mockReset()
      .mockRejectedValueOnce(new DineFlowApiError(409, 'PRICE_CHANGED', 'Prices changed.'))
      .mockResolvedValue(order);
    await loseOneDosa();
    await click('+');
    await submit();
    expect(sent()[1]![2]).not.toBe(sent()[0]![2]);
    expect(check).not.toHaveBeenCalled();
  });
});
