import { useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Copy, Download, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { GuestAddressDto, RestaurantTableDto } from '@dineflow/contracts';
import { Button, StateBanner } from '@dineflow/ui';

type PrintableTable = RestaurantTableDto & { qrUrl: string };
/** A code is worth printing only for a table guests can use, and only once its address is known. */
export const isPrintable = (table: RestaurantTableDto): table is PrintableTable => table.active && table.qrUrl !== null;

const WIDTH = 1000;
const HEIGHT = 1260;
/** The largest text size, up to `max`, at which even wide letters stay inside the label. */
const fit = (text: string, max: number) => Math.min(max, 920 / ([...text].length * 0.95));

/** One drawing serves the preview, both downloads and printing, so they can never differ. */
function QrLabel({ table, testOnly, ref }: { table: PrintableTable; testOnly: boolean; ref?: React.Ref<SVGSVGElement> }) {
  const title = `Table ${table.tableNumber}`;
  const text = { x: WIDTH / 2, textAnchor: 'middle' as const, fill: '#000000', fontFamily: 'Arial, Helvetica, sans-serif' };
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={WIDTH}
      height={HEIGHT}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`QR code for ${title}, ${table.areaName}${testOnly ? ', test only' : ''}`}
      className="block h-auto w-full"
    >
      <rect width={WIDTH} height={HEIGHT} fill="#ffffff" />
      {/* The four-module margin is the quiet zone scanners need. */}
      <QRCodeSVG value={table.qrUrl} size={WIDTH} level="M" marginSize={4} aria-hidden="true" />
      <text {...text} y={1050} fontSize={fit(title, 100)} fontWeight="bold">
        {title}
      </text>
      <text {...text} y={1125} fontSize={fit(table.areaName, 50)}>
        {table.areaName}
      </text>
      {testOnly && (
        <text {...text} y={1215} fontSize={60} fontWeight="bold">
          TEST ONLY
        </text>
      )}
    </svg>
  );
}

const serialize = (svg: SVGSVGElement) => new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });

async function toPng(svg: SVGSVGElement): Promise<Blob> {
  const url = URL.createObjectURL(serialize(svg));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.getContext('2d')!.drawImage(image, 0, 0, WIDTH, HEIGHT);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image was produced'))), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

function save(blob: Blob, table: RestaurantTableDto, extension: 'svg' | 'png') {
  const name = table.tableNumber.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'table';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `dineflow-table-${name}-qr.${extension}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Prints table labels and nothing else of the page. */
export function PrintCodesButton({
  tables,
  testOnly,
  children,
}: {
  tables: RestaurantTableDto[];
  testOnly: boolean;
  children: React.ReactNode;
}) {
  const [printing, setPrinting] = useState(false);
  const printable = tables.filter(isPrintable).sort((a, b) => a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true }));
  const print = () => {
    // The labels have to be on the page before the print dialog reads it.
    flushSync(() => setPrinting(true));
    window.addEventListener('afterprint', () => setPrinting(false), { once: true });
    window.print();
  };
  return (
    <>
      <Button variant="secondary" className="gap-1.5" disabled={printable.length === 0} onClick={print}>
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        {children}
      </Button>
      {printing &&
        createPortal(
          <div className="hidden print:block" data-testid="qr-print-sheet">
            <style>{'@media print { #root { display: none !important; } @page { margin: 12mm; } }'}</style>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6mm' }}>
              {printable.map((table) => (
                <div key={table.id} style={{ width: '80mm', breakInside: 'avoid', border: '0.2mm dashed #999999' }}>
                  <QrLabel table={table} testOnly={testOnly} />
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export function TableQrCode({ table, guestAddress }: { table: RestaurantTableDto; guestAddress: GuestAddressDto | null }) {
  const label = useRef<SVGSVGElement>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);

  if (!guestAddress || !table.qrUrl) {
    return (
      <StateBanner
        tone="warning"
        message="No guest address is configured, so there is no QR code to show. Set GUEST_PUBLIC_BASE_URL on the server and restart it."
      />
    );
  }
  if (!isPrintable(table)) {
    return <StateBanner tone="info" message="This table is disabled and its QR code does not work. Re-enable the table to use its code." />;
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(table.qrUrl);
      setFeedback({ tone: 'success', message: 'Guest address copied.' });
    } catch {
      setFeedback({ tone: 'danger', message: 'The browser did not allow copying. Select the address above and copy it yourself.' });
    }
  };
  const download = async (extension: 'svg' | 'png') => {
    try {
      save(extension === 'svg' ? serialize(label.current!) : await toPng(label.current!), table, extension);
      setFeedback({ tone: 'success', message: `${extension.toUpperCase()} file for Table ${table.tableNumber} created.` });
    } catch {
      setFeedback({ tone: 'danger', message: `The ${extension.toUpperCase()} file could not be created. Try the other format or print the code.` });
    }
  };

  return (
    <div className="space-y-3">
      {guestAddress.testOnly && (
        <StateBanner tone="warning" message="Test address: codes are marked TEST ONLY. Do not place them on tables for guests." />
      )}
      <div className="mx-auto max-w-[220px] rounded-lg border" style={{ borderColor: 'var(--df-border-subtle)' }}>
        <QrLabel ref={label} table={table} testOnly={guestAddress.testOnly} />
      </div>
      <p className="select-all break-all font-mono text-[11px]" style={{ color: 'var(--df-text-secondary)' }}>
        {table.qrUrl}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" className="gap-1.5" onClick={() => void copy()}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy address
        </Button>
        {(['png', 'svg'] as const).map((extension) => (
          <Button key={extension} variant="secondary" className="gap-1.5" onClick={() => void download(extension)}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download {extension.toUpperCase()}
          </Button>
        ))}
        <PrintCodesButton tables={[table]} testOnly={guestAddress.testOnly}>
          Print this code
        </PrintCodesButton>
      </div>
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}
    </div>
  );
}
