/** M3-U-POS-07 (F-NEW-01): dishes chosen for one table visit are never sent to another. */
import '@testing-library/jest-dom/vitest';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DineFlowApiError } from '@dineflow/api-client';
import { opsApi } from '../../lib/api.ts';
import { readPosSubmission } from './posSubmission.ts';
import { WaiterPosPanel } from './WaiterPosPanel.tsx';

vi.mock('../auth/context/AuthContext.tsx', () => ({ useAuth: () => ({ user: { id: 'w1' } }) }));

type Visit = { id: string; status: 'OPEN' | 'CLOSING' };
const table = (n: number, activeSession: Visit | null) => ({ id: `t${n}`, tableNumber: `T${n}`, areaName: 'Main Hall', activeSession });
const open = (id: string): Visit => ({ id, status: 'OPEN' });
const item = (id: string, name: string, variants: unknown[] = []) => ({
  id, name, categoryId: 'c1', categoryName: 'Tiffin', basePriceMinor: '13000', pricingStatus: 'FIXED',
  available: true, pricingVersion: 1, variants, modifierGroups: [],
});

let client: QueryClient;
let floor: ReturnType<typeof table>[];
let send: ReturnType<typeof vi.fn>;
let quote: ReturnType<typeof vi.fn>;
let check: ReturnType<typeof vi.fn>;
const sentTo = () => send.mock.calls.map((c) => c[0] as string);
const confirmButton = () => screen.queryByRole('button', { name: /Confirm & send to kitchen/ });
const settled = () => waitFor(() => expect(client.isFetching() + client.isMutating()).toBe(0));

async function mount(initialSessionId?: string) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <WaiterPosPanel initialSessionId={initialSessionId} />
    </QueryClientProvider>,
  );
  await settled();
}
/** The screen has caught up once it offers exactly the visits that are open now. */
const floorShown = () =>
  waitFor(() =>
    expect([...document.querySelectorAll<HTMLOptionElement>('option:not([disabled])')].map((o) => o.value)).toEqual(
      floor.flatMap((t) => (t.activeSession?.status === 'OPEN' ? [t.activeSession.id] : [])),
    ),
  );
/** The floor as the server now reports it, delivered the way a realtime event delivers it. */
async function floorBecomes(...tables: ReturnType<typeof table>[]) {
  floor = tables;
  await act(() => client.invalidateQueries({ queryKey: ['staff', 'floor'] }));
  await floorShown();
  await settled();
}
const click = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settled();
};
const addDosa = () => click('Add Plain Dosa to POS order');
const choose = (sessionId: string) => fireEvent.change(screen.getByRole('combobox'), { target: { value: sessionId } });
/** Do what staff would do: press Confirm if the screen offers it. */
async function tryToSend() {
  await settled();
  const button = confirmButton();
  if (button && !button.hasAttribute('disabled')) await click(/Confirm & send to kitchen/);
}
const expectBlocked = (tableNumber: string) => {
  expect(screen.getByText(new RegExp(`Table ${tableNumber} is no longer open for ordering`))).toBeInTheDocument();
  expect(confirmButton()).toBeDisabled();
  expect(screen.getByText('1 × Plain Dosa')).toBeInTheDocument();
};

beforeEach(() => {
  localStorage.clear();
  floor = [table(2, open('s2')), table(5, open('s5'))];
  vi.spyOn(opsApi, 'getStaffFloor').mockImplementation(async () => ({ tables: floor }) as never);
  vi.spyOn(opsApi, 'getStaffMenu').mockResolvedValue({
    restaurantName: 'Ramanam', categories: [],
    items: [item('m1', 'Plain Dosa'), item('m2', 'Vada'), item('m3', 'Thali', [{ id: 'v1', name: 'Large', priceMinor: '20000', active: true }])],
  } as never);
  quote = vi.fn(async (_s: string, input: { items: unknown[] }) => ({
    items: input.items.map(() => ({ lineAmountMinor: '13000' })), subtotalMinor: '13000', estimatedTotalMinor: '13650',
  }));
  send = vi.fn(async (sessionId: string) => ({ id: 'o1', displayNumber: 'ORD-7', tableNumber: sessionId === 's5' ? 'T5' : 'T2' }));
  check = vi.fn().mockResolvedValue({ outcome: 'NOT_COMMITTED' });
  vi.spyOn(opsApi, 'quoteStaffPosOrder').mockImplementation(quote as never);
  vi.spyOn(opsApi, 'createStaffPosOrder').mockImplementation(send as never);
  vi.spyOn(opsApi, 'reconcileStaffPosOrder').mockImplementation(check as never);
});
afterEach(() => {
  onlineManager.setOnline(true);
  cleanup();
  vi.restoreAllMocks();
});

describe('F-NEW-01 reproduction: a filled POS order never changes table visit', () => {
  it('path 1: the chosen visit starts checkout while another table is open', async () => {
    await mount('s5');
    await addDosa();
    await floorBecomes(table(2, open('s2')), table(5, { id: 's5', status: 'CLOSING' }));
    await tryToSend();
    expect(sentTo()).toEqual([]);
    expectBlocked('T5');
  });

  it('path 1: the chosen visit disappears while another table is open', async () => {
    await mount('s5');
    await addDosa();
    await floorBecomes(table(2, open('s2')), table(5, null));
    await tryToSend();
    expect(sentTo()).toEqual([]);
    expectBlocked('T5');
  });

  it('path 2: no table was chosen and an earlier one opens', async () => {
    floor = [table(2, null), table(5, open('s5'))];
    await mount();
    await addDosa();
    await floorBecomes(table(2, open('s2')), table(5, open('s5')));
    await tryToSend();
    expect(sentTo()).toEqual(['s5']);
  });

  it('path 3: the last visit closes and another table opens', async () => {
    floor = [table(2, null), table(5, open('s5'))];
    await mount('s5');
    await addDosa();
    await floorBecomes(table(2, null), table(5, null));
    await floorBecomes(table(2, open('s9')), table(5, null));
    await tryToSend();
    expect(sentTo()).toEqual([]);
    expectBlocked('T5');
  });

  it('path 3: the same table gets a new visit', async () => {
    floor = [table(2, null), table(5, open('s5'))];
    await mount('s5');
    await addDosa();
    await floorBecomes(table(2, null), table(5, null));
    await floorBecomes(table(2, null), table(5, open('s5-next-party')));
    await tryToSend();
    expect(sentTo()).toEqual([]);
    expectBlocked('T5');
  });

  it('the visit changes between pressing Confirm and the request leaving', async () => {
    await mount('s5');
    await addDosa();
    onlineManager.setOnline(false);
    fireEvent.click(confirmButton()!);
    await waitFor(() => expect(client.isMutating()).toBe(1));
    expect(sentTo()).toEqual([]); // waiting for the network
    floor = [table(2, open('s2')), table(5, { id: 's5', status: 'CLOSING' })];
    await act(async () => client.setQueryData(['staff', 'floor'], { tables: floor }));
    await floorShown();
    await act(async () => onlineManager.setOnline(true));
    await settled();
    expect(sentTo()).toEqual([]);
    expect(readPosSubmission('s2')).toBeNull();
    expect(readPosSubmission('s5')).toBeNull();
  });

  it('staff move to another table while the request waits for the network', async () => {
    await mount('s5');
    await addDosa();
    onlineManager.setOnline(false);
    fireEvent.click(confirmButton()!);
    await waitFor(() => expect(client.isMutating()).toBe(1));
    choose('s2');
    fireEvent.click(screen.getByRole('button', { name: 'Add Vada to POS order' }));
    expect(await screen.findByText('1 × Vada')).toBeInTheDocument();
    await act(async () => onlineManager.setOnline(true));
    await settled();
    expect(sentTo()).toEqual([]);
    expect(screen.getByText('1 × Vada')).toBeInTheDocument();
    expect(readPosSubmission('s2')).toBeNull();
  });

  it('the visit changes while dish options are being chosen', async () => {
    await mount('s5');
    await click('Add Thali to POS order');
    await floorBecomes(table(2, open('s2')), table(5, null));
    await click(/Add to order/i);
    await tryToSend();
    expect(sentTo()).toEqual([]);
    expect(screen.getByText(/Table T5 is no longer open for ordering/)).toBeInTheDocument();
  });
});

describe('what staff can still do', () => {
  it('sends to the visit the order was built for while it stays open', async () => {
    await mount('s5');
    await addDosa();
    await floorBecomes(table(1, open('s1')), table(2, open('s2')), table(5, open('s5')));
    await tryToSend();
    expect(sentTo()).toEqual(['s5']);
    expect(screen.getByText(/for Table T5 confirmed/)).toBeInTheDocument();
  });

  it('lets an empty order follow the floor as before', async () => {
    await mount('s5');
    await floorBecomes(table(2, open('s2')), table(5, null));
    expect(screen.queryByText(/no longer open for ordering/)).not.toBeInTheDocument();
    await addDosa();
    await tryToSend();
    expect(sentTo()).toEqual(['s2']);
  });

  it('starts clean for another table only after the dishes are discarded', async () => {
    await mount('s5');
    await addDosa();
    await floorBecomes(table(2, open('s2')), table(5, null));
    expect(screen.getByRole('combobox')).toBeDisabled();
    await click('Discard these dishes');
    expect(screen.queryByText('1 × Plain Dosa')).not.toBeInTheDocument();
    expect(sentTo()).toEqual([]);
    await click('Add Vada to POS order');
    await tryToSend();
    expect(sentTo()).toEqual(['s2']);
    expect(send.mock.calls[0]![1].items.map((i: { menuItemId: string }) => i.menuItemId)).toEqual(['m2']);
  });

  it('keeps the dishes visible when no visit is open at all', async () => {
    await mount('s5');
    await addDosa();
    await floorBecomes(table(2, null), table(5, null));
    expectBlocked('T5');
    await click('Discard these dishes');
    expect(screen.getByText(/No active OPEN dining sessions found/)).toBeInTheDocument();
  });

  it('allows the order again if checkout is reopened for the same visit', async () => {
    await mount('s5');
    await addDosa();
    await floorBecomes(table(2, open('s2')), table(5, { id: 's5', status: 'CLOSING' }));
    expectBlocked('T5');
    await floorBecomes(table(2, open('s2')), table(5, open('s5')));
    await tryToSend();
    expect(sentTo()).toEqual(['s5']);
  });

  it('asks for no quote for a visit that is no longer open', async () => {
    await mount('s5');
    await addDosa();
    await floorBecomes(table(2, open('s2')), table(5, null));
    await click('+');
    expect(new Set(quote.mock.calls.map((c) => c[0]))).toEqual(new Set(['s5']));
    expect(quote).toHaveBeenCalledTimes(1);
  });

  it('shows the visit has closed when the server refuses the order first', async () => {
    await mount('s5');
    await addDosa();
    floor = [table(2, open('s2')), table(5, { id: 's5', status: 'CLOSING' })];
    send.mockRejectedValueOnce(new DineFlowApiError(409, 'SESSION_NOT_OPEN', 'Not open.'));
    await tryToSend();
    expect(sentTo()).toEqual(['s5']);
    expectBlocked('T5');
    expect(readPosSubmission('s5')).toBeNull();
  });
});

describe('an unanswered order whose visit then closes', () => {
  const lose = async () => {
    await mount('s5');
    await addDosa();
    send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await tryToSend();
    await floorBecomes(table(2, open('s2')), table(5, { id: 's5', status: 'CLOSING' }));
  };

  it('stays with its own visit, is checked under its own key and is never resent', async () => {
    await lose();
    const { key } = readPosSubmission('s5')!;
    expect(key).toBe(send.mock.calls[0]![2]);
    expect(screen.getByText(/An order for this table was not confirmed/)).toBeInTheDocument();
    expectBlocked('T5');
    check.mockResolvedValue({ outcome: 'COMMITTED', order: { id: 'o1', displayNumber: 'ORD-7', tableNumber: 'T5' } });
    await click('Check earlier order');
    expect(check.mock.calls).toEqual([['s5', key]]);
    expect(screen.getByText(/ORD-7 was received/)).toBeInTheDocument();
    expect(sentTo()).toEqual(['s5']);
    expect(readPosSubmission('s2')).toBeNull();
  });

  it('is not forgotten when the dishes are discarded', async () => {
    await lose();
    const before = readPosSubmission('s5');
    await click('Discard these dishes');
    expect(readPosSubmission('s5')).toEqual(before);
    expect(screen.getByText(/An order for this table was not confirmed/)).toBeInTheDocument();
    await click('Check earlier order');
    expect(check.mock.calls).toEqual([['s5', before!.key]]);
    expect(sentTo()).toEqual(['s5']);
  });

  it('does not stop staff from serving another table afterwards', async () => {
    await lose();
    await click('Discard these dishes');
    choose('s2');
    await click('Add Vada to POS order');
    await tryToSend();
    expect(sentTo()).toEqual(['s5', 's2']);
    expect(readPosSubmission('s5')).not.toBeNull();
  });
});

describe('a late answer for another visit', () => {
  it('does not change the order now being built', async () => {
    await mount('s5');
    await addDosa();
    let answer!: (order: unknown) => void;
    send.mockImplementationOnce(() => new Promise((r) => { answer = r; }));
    fireEvent.click(confirmButton()!);
    await waitFor(() => expect(sentTo()).toEqual(['s5']));
    choose('s2');
    fireEvent.click(screen.getByRole('button', { name: 'Add Plain Dosa to POS order' }));
    await act(async () => answer({ id: 'o1', displayNumber: 'ORD-7', tableNumber: 'T5' }));
    await settled();
    expect(screen.getByText('1 × Plain Dosa')).toBeInTheDocument();
    expect(screen.getByText(/ORD-7 for Table T5 confirmed/)).toBeInTheDocument();
    expect(sentTo()).toEqual(['s5']);
  });
});
