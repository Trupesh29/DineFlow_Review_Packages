import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdminAuditEntryDto, RestaurantConfigDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';

export function SettingsAndAuditPanel({
  restaurant,
  recentAudit,
}: {
  restaurant: RestaurantConfigDto;
  recentAudit: AdminAuditEntryDto[];
}) {
  const qc = useQueryClient();
  const [cgstBps, setCgstBps] = useState(String(restaurant.demoCgstBps));
  const [sgstBps, setSgstBps] = useState(String(restaurant.demoSgstBps));
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);

  const taxMut = useMutation({
    mutationFn: () =>
      opsApi.updateDemoTaxSettings({
        demoCgstBps: Number(cgstBps),
        demoSgstBps: Number(sgstBps),
      }),
    onSuccess: (updated) => {
      setFeedback({
        tone: 'success',
        message: `Demonstration tax updated (${updated.demoCgstBps} bps CGST + ${updated.demoSgstBps} bps SGST). Applies to future dining sessions.`,
      });
      void qc.invalidateQueries({ queryKey: ['admin', 'config'] });
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  return (
    <div className="space-y-4">
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <h2 className="text-base font-bold">Restaurant profile & demonstration tax</h2>
          <div className="mt-3 space-y-2 text-sm">
            <p><strong>Name:</strong> {restaurant.name}</p>
            <p><strong>Currency / Timezone:</strong> {restaurant.currency} · {restaurant.timezone}</p>
          </div>

          <div className="mt-3">
            <StateBanner
              tone="warning"
              message="Non-fiscal academic demonstration tax only (G04). Changes apply to future dining sessions; never generate GSTINs."
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              taxMut.mutate();
            }}
            className="mt-4 grid grid-cols-2 gap-3"
          >
            <div>
              <label className="block text-xs font-semibold" htmlFor="demo-cgst-bps">
                Demo CGST (basis points)
              </label>
              <input
                id="demo-cgst-bps"
                type="number"
                min={0}
                max={5000}
                value={cgstBps}
                onChange={(e) => setCgstBps(e.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--df-border-control)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold" htmlFor="demo-sgst-bps">
                Demo SGST (basis points)
              </label>
              <input
                id="demo-sgst-bps"
                type="number"
                min={0}
                max={5000}
                value={sgstBps}
                onChange={(e) => setSgstBps(e.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--df-border-control)' }}
              />
            </div>
            <div className="col-span-2">
              <Button type="submit" disabled={taxMut.isPending}>
                {taxMut.isPending ? 'Saving...' : 'Save demonstration tax'}
              </Button>
            </div>
          </form>
        </Panel>

        <Panel>
          <h2 className="text-base font-bold">Recent configuration audit history</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--df-border-subtle)', color: 'var(--df-text-secondary)' }}>
                  <th className="py-1.5 pr-2">Action</th>
                  <th className="py-1.5 pr-2">Target</th>
                  <th className="py-1.5">Time</th>
                </tr>
              </thead>
              <tbody>
                {recentAudit.slice(0, 12).map((row) => (
                  <tr key={row.id} className="border-b" style={{ borderColor: 'var(--df-border-subtle)' }}>
                    <td className="py-1.5 pr-2 font-mono">{row.action}</td>
                    <td className="py-1.5 pr-2">{row.targetType}</td>
                    <td className="py-1.5">{new Date(row.occurredAt).toLocaleTimeString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
