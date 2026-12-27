import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdminKitchenStationDto, AdminStaffMemberDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';

export function StationsAndStaffPanel({
  stations,
  staff,
}: {
  stations: AdminKitchenStationDto[];
  staff: AdminStaffMemberDto[];
}) {
  const qc = useQueryClient();
  const [stationName, setStationName] = useState('');
  const [draftStationsByUser, setDraftStationsByUser] = useState<Record<string, string[]>>({});
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'config'] });

  const createStationMut = useMutation({
    mutationFn: () => opsApi.createStation({ name: stationName.trim() }),
    onSuccess: (created) => {
      setStationName('');
      setFeedback({ tone: 'success', message: `Kitchen station "${created.name}" created.` });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const updateAssignmentsMut = useMutation({
    mutationFn: (vars: { userId: string; stationIds: string[] }) =>
      opsApi.updateStaffStations(vars.userId, { stationIds: vars.stationIds }),
    onSuccess: (updated) => {
      setFeedback({
        tone: 'success',
        message: `Updated station assignments for ${updated.name}.`,
      });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const kitchenStaff = staff.filter((u) => u.roles.includes('KITCHEN'));

  return (
    <div className="space-y-4">
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <h2 className="text-base font-bold">Kitchen stations ({stations.length})</h2>
          <ul className="mt-3 divide-y" style={{ borderColor: 'var(--df-border-subtle)' }}>
            {stations.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium">{s.name}</span>
                <StatusPill tone={s.active ? 'success' : 'neutral'} label={s.active ? 'Active' : 'Inactive'} />
              </li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (stationName.trim()) createStationMut.mutate();
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              aria-label="New kitchen station name"
              value={stationName}
              onChange={(e) => setStationName(e.target.value)}
              placeholder="e.g., Grill & Chaat"
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: 'var(--df-border-control)' }}
            />
            <Button type="submit" disabled={createStationMut.isPending || !stationName.trim()}>
              Add station
            </Button>
          </form>
        </Panel>

        <Panel>
          <h2 className="text-base font-bold">Kitchen staff station assignments</h2>
          <p className="mt-1 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            Same-restaurant station integrity (F-03) enforced at both service and database levels.
          </p>

          <div className="mt-4 space-y-4">
            {kitchenStaff.map((member) => {
              const selectedIds =
                draftStationsByUser[member.id] ?? member.assignedStations.map((s) => s.id);
              return (
                <div
                  key={member.id}
                  className="rounded-lg border p-3"
                  style={{ borderColor: 'var(--df-border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold">{member.name}</p>
                      <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>{member.login}</p>
                    </div>
                    <Button
                      disabled={updateAssignmentsMut.isPending}
                      onClick={() => updateAssignmentsMut.mutate({ userId: member.id, stationIds: selectedIds })}
                    >
                      Save stations
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {stations.filter((s) => s.active).map((st) => {
                      const checked = selectedIds.includes(st.id);
                      return (
                        <label key={st.id} className="flex items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...selectedIds, st.id]
                                : selectedIds.filter((id) => id !== st.id);
                              setDraftStationsByUser((prev) => ({ ...prev, [member.id]: next }));
                            }}
                          />
                          <span>{st.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}
