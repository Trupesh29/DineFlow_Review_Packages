/** M3-E-QR-05 and 07, F-NEW-05: what the owner sees and what the screen asks the server to do. */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DineFlowApiError } from '@dineflow/api-client';
import type { DiningAreaDto, GuestAddressDto, RestaurantTableDto } from '@dineflow/contracts';
import { opsApi } from '../../lib/api.ts';
import { TablesAndAreasPanel } from './TablesAndAreasPanel.tsx';

const SITE = 'https://guest.example.test';
const area = { id: 'a1', name: 'Main Hall' } as DiningAreaDto;
const table = (n: string, over: Partial<RestaurantTableDto> = {}): RestaurantTableDto => ({
  id: `id-${n}`, restaurantId: 'r1', areaId: 'a1', areaName: 'Main Hall', tableNumber: n, capacity: 4,
  qrIdentifier: `tbl_${n}`, qrPath: `/guest/table/tbl_${n}`, qrUrl: `${SITE}/guest/table/tbl_${n}`,
  operationalStatus: 'AVAILABLE', active: true, gridX: null, gridY: null, version: 7, ...over,
});

let rotate: ReturnType<typeof vi.fn>;
let print: ReturnType<typeof vi.fn>;
function show(tables: RestaurantTableDto[], guestAddress: GuestAddressDto | null = { baseUrl: SITE, testOnly: true }) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <TablesAndAreasPanel areas={[area]} tables={tables} guestAddress={guestAddress} />
    </QueryClientProvider>,
  );
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const code = (name: RegExp) => screen.queryByRole('img', { name });

beforeEach(() => {
  rotate = vi.fn().mockResolvedValue(table('T1', { version: 8 }));
  vi.spyOn(opsApi, 'rotateTableQr').mockImplementation(rotate as never);
  print = vi.fn();
  vi.stubGlobal('print', print);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the QR code of a table', () => {
  it('shows the guest address, never the address of the staff site', () => {
    show([table('T1')]);
    expect(code(/QR code for Table T1, Main Hall, test only/)).toBeInTheDocument();
    expect(screen.getByText(`${SITE}/guest/table/tbl_T1`)).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain(window.location.origin);
  });

  it('drops the test mark only for a permanent address', () => {
    show([table('T1')], { baseUrl: SITE, testOnly: false });
    expect(code(/^QR code for Table T1, Main Hall$/)).toBeInTheDocument();
    expect(screen.queryByText(/TEST ONLY/)).not.toBeInTheDocument();
  });

  it('shows no code and says why when no guest address is configured', () => {
    show([table('T1', { qrUrl: null })], null);
    expect(screen.getByText(/No guest address is configured.*GUEST_PUBLIC_BASE_URL/)).toBeInTheDocument();
    expect(code(/QR code/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print all QR codes (0)' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Download|Copy/ })).not.toBeInTheDocument();
  });

  it('offers no code for a disabled table', () => {
    show([table('T1', { active: false, operationalStatus: 'DISABLED' })]);
    expect(screen.getByText(/This table is disabled and its QR code does not work/)).toBeInTheDocument();
    expect(code(/QR code/)).not.toBeInTheDocument();
  });

  it('says so when the browser refuses to copy', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    show([table('T1')]);
    press('Copy address');
    expect(await screen.findByText(/did not allow copying/)).toBeInTheDocument();
  });
});

describe('printing', () => {
  it('prints every usable table once, in natural order, and clears up afterwards', () => {
    show([table('T10'), table('T2'), table('T3', { active: false }), table('T1')]);
    press('Print all QR codes (3)');
    const sheet = screen.getByTestId('qr-print-sheet');
    expect(within(sheet).getAllByRole('img', { hidden: true }).filter((e) => e.getAttribute('aria-label')).map((e) => e.getAttribute('aria-label'))).toEqual(
      ['T1', 'T2', 'T10'].map((n) => `QR code for Table ${n}, Main Hall, test only`),
    );
    expect(print).toHaveBeenCalledTimes(1);
    fireEvent(window, new Event('afterprint'));
    expect(screen.queryByTestId('qr-print-sheet')).not.toBeInTheDocument();
  });
});

describe('replacing a code', () => {
  it('needs a warning, a reason and a confirmation', async () => {
    show([table('T1')]);
    press('Rotate QR');
    expect(screen.getByText(/Every printed code for Table T1 stops working at once/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm QR rotation' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: '  Sticker stolen ' } });
    press('Confirm QR rotation');
    expect(await screen.findByText(/Table T1 has a new QR code. The old one no longer works/)).toBeInTheDocument();
    expect(rotate.mock.calls).toEqual([['id-T1', { expectedVersion: 7, reason: 'Sticker stolen' }]]);
  });

  it('changes nothing when the owner decides to keep the code', async () => {
    show([table('T1')]);
    press('Rotate QR');
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Sticker stolen' } });
    const keep = screen.getByRole('button', { name: 'Keep the current code' });
    expect(keep).toHaveAttribute('type', 'button'); // inside a form, a plain button would submit it
    fireEvent.click(keep);
    await waitFor(() => expect(screen.queryByLabelText('Reason')).not.toBeInTheDocument());
    expect(rotate).not.toHaveBeenCalled();
  });

  it('explains a refusal and keeps the current code', async () => {
    rotate.mockRejectedValue(new DineFlowApiError(409, 'TABLE_HAS_ACTIVE_VISIT', 'This table has an active visit.'));
    show([table('T1', { operationalStatus: 'OCCUPIED' })]);
    press('Rotate QR');
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Sticker stolen' } });
    press('Confirm QR rotation');
    expect(await screen.findByText('This table has an active visit.')).toBeInTheDocument();
    expect(screen.getByText(`${SITE}/guest/table/tbl_T1`)).toBeInTheDocument();
  });
});
