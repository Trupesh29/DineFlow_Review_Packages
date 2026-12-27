import { Printer } from 'lucide-react';
import type { ReceiptDto } from '@dineflow/contracts';
import { Button, Panel, StatusPill } from '@dineflow/ui';
import { formatInrFromMinor } from './currency.ts';

function methodLabel(method: ReceiptDto['snapshot']['paymentMethod']): string {
  if (method === 'CASH') return 'Cash';
  if (method === 'UPI_EXTERNAL') return 'External UPI';
  return 'External Card';
}

export function ReceiptPrintableCard({ receipt }: { receipt: ReceiptDto }) {
  const s = receipt.snapshot;
  return (
    <Panel className="space-y-4 print:border-0 print:shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>
            {s.restaurantName}
          </p>
          {s.restaurantTagline && (
            <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
              {s.restaurantTagline}
            </p>
          )}
          <h3 className="mt-1 text-base font-bold">Receipt {receipt.receiptNumber}</h3>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            Table {s.tableNumber} · {s.areaName} · Rev #{s.revisionNumber}
          </p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <StatusPill tone={receipt.status === 'EFFECTIVE' ? 'success' : 'danger'} label={receipt.status} />
          <Button variant="secondary" onClick={() => window.print()} aria-label="Print or save receipt">
            <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      <div className="space-y-1.5 text-sm">
        {s.items.map((item) => (
          <div key={item.billItemId} className="flex items-start justify-between gap-3">
            <span className="min-w-0 flex-1 break-words">
              {item.quantity} × {item.descriptionSnapshot}
            </span>
            <span className="shrink-0 font-medium">{formatInrFromMinor(item.lineAmountMinor)}</span>
          </div>
        ))}
      </div>

      <div className="space-y-1 border-t pt-3 text-sm" style={{ borderColor: 'var(--df-border-subtle)' }}>
        <div className="flex justify-between">
          <span style={{ color: 'var(--df-text-secondary)' }}>Food subtotal</span>
          <span>{formatInrFromMinor(s.subtotalMinor)}</span>
        </div>
        <div className="flex justify-between">
          <span style={{ color: 'var(--df-text-secondary)' }}>Demo CGST ({(s.cgstBps / 100).toFixed(1)}%)</span>
          <span>{formatInrFromMinor(s.cgstMinor)}</span>
        </div>
        <div className="flex justify-between">
          <span style={{ color: 'var(--df-text-secondary)' }}>Demo SGST ({(s.sgstBps / 100).toFixed(1)}%)</span>
          <span>{formatInrFromMinor(s.sgstMinor)}</span>
        </div>
        <div className="flex justify-between border-t pt-2 text-base font-bold" style={{ borderColor: 'var(--df-border-subtle)' }}>
          <span>Total paid</span>
          <span style={{ color: 'var(--df-brand-primary)' }}>{formatInrFromMinor(s.totalPaidMinor)}</span>
        </div>
        <div className="flex justify-between text-xs pt-1" style={{ color: 'var(--df-text-secondary)' }}>
          <span>Payment method</span>
          <span>{methodLabel(s.paymentMethod)}</span>
        </div>
        {s.cashTenderMinor && (
          <div className="flex justify-between text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            <span>Cash tendered / Change</span>
            <span>
              {formatInrFromMinor(s.cashTenderMinor)} / {formatInrFromMinor(s.changeMinor ?? '0')}
            </span>
          </div>
        )}
        <div className="flex justify-between text-xs" style={{ color: 'var(--df-text-secondary)' }}>
          <span>Cashier</span>
          <span>{s.cashierName}</span>
        </div>
        <div className="flex justify-between text-xs" style={{ color: 'var(--df-text-secondary)' }}>
          <span>Settled at</span>
          <span>{new Date(s.settledAt).toLocaleString()}</span>
        </div>
      </div>

      <p
        className="rounded-lg px-3 py-2 text-xs"
        style={{ backgroundColor: 'var(--df-surface-muted)', color: 'var(--df-text-secondary)' }}
      >
        {s.nonFiscalNotice}
      </p>
    </Panel>
  );
}
