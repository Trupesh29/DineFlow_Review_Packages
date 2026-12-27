import { useEffect, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { DineFlowApiError } from '@dineflow/api-client';
import type { WorkspaceProbeResponse } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill, type SemanticTone } from '@dineflow/ui';
import { useAuth } from '../features/auth/context/AuthContext.tsx';

export interface WorkspaceNavItem {
  label: string;
  active?: boolean;
  milestone: string;
  onSelect?: () => void;
}

/** Shown instead of probing while the probe target is not yet known (e.g. kitchen stations loading). */
export interface WorkspaceProbeIdleState {
  pillTone: SemanticTone;
  pillLabel: string;
  bannerTone: 'info' | 'warning' | 'danger' | 'success';
  message: string;
}

export function WorkspaceShellFrame({
  roleLabel,
  title,
  subtitle,
  navItems,
  probeKey,
  probeFn,
  probeEnabled = true,
  probeIdleState,
  workspaceLabel,
  hideSidebar = false,
  children,
}: {
  roleLabel: string;
  title: string;
  subtitle: string;
  navItems: WorkspaceNavItem[];
  probeKey: string[];
  probeFn: () => Promise<WorkspaceProbeResponse>;
  /** R04-H K01: only probe once the target resource is valid; never map "not ready" to Denied. */
  probeEnabled?: boolean;
  probeIdleState?: WorkspaceProbeIdleState;
  /** R04-H M01: role-accurate label for the verified banner (defaults to the probed route name). */
  workspaceLabel?: string;
  hideSidebar?: boolean;
  children?: ReactNode;
}) {
  const { user, logout, handleUnauthorized } = useAuth();

  useEffect(() => {
    if (user) {
      document.title = `${user.restaurantName} · ${roleLabel} · DineFlow`;
    }
  }, [user, roleLabel]);

  const probe = useQuery<WorkspaceProbeResponse, DineFlowApiError>({
    queryKey: probeKey,
    queryFn: async () => {
      try {
        return await probeFn();
      } catch (err) {
        if (err instanceof DineFlowApiError && err.status === 401) {
          handleUnauthorized();
        }
        throw err;
      }
    },
    retry: false,
    enabled: probeEnabled,
  });

  const idle: WorkspaceProbeIdleState | null = !probeEnabled
    ? (probeIdleState ?? { pillTone: 'warning', pillLabel: 'Verifying', bannerTone: 'info', message: 'Verifying server role and resource scope...' })
    : null;

  const mobileNavItems = navItems.filter((item): item is WorkspaceNavItem & { onSelect: () => void } => Boolean(item.onSelect));

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div
      data-experience="operations"
      className="flex min-h-screen flex-col lg:flex-row"
      style={{ backgroundColor: 'var(--df-canvas-workspace)', color: 'var(--df-text-primary)', fontFamily: 'var(--df-font-ui)' }}
    >
      {!hideSidebar && (
        <aside className="hidden w-60 shrink-0 flex-col justify-between border-r bg-white p-4 lg:flex" style={{ borderColor: 'var(--df-border-subtle)' }}>
          <div>
            <div className="flex items-center gap-2.5 px-2 py-1">
              <span className="grid h-8 w-8 place-items-center rounded-lg text-sm font-bold text-white" style={{ backgroundColor: 'var(--df-brand-primary)' }}>
                D
              </span>
              <span className="font-bold">DineFlow</span>
            </div>
            <p className="mt-5 px-2 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
              {roleLabel}
            </p>
            <nav aria-label={`${roleLabel} navigation`} className="mt-2 space-y-1">
              {navItems.map((item) =>
                item.onSelect ? (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onSelect}
                    aria-current={item.active ? 'page' : undefined}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors"
                    style={
                      item.active
                        ? { backgroundColor: 'var(--df-brand-subtle)', color: 'var(--df-brand-primary)' }
                        : { color: 'var(--df-text-secondary)' }
                    }
                  >
                    <span>{item.label}</span>
                    {!item.active && <span className="text-[11px]">{item.milestone}</span>}
                  </button>
                ) : (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium"
                    style={
                      item.active
                        ? { backgroundColor: 'var(--df-brand-subtle)', color: 'var(--df-brand-primary)' }
                        : { color: 'var(--df-text-secondary)' }
                    }
                  >
                    <span>{item.label}</span>
                    {!item.active && <span className="text-[11px]">{item.milestone}</span>}
                  </div>
                ),
              )}
            </nav>
          </div>
          <div className="border-t pt-3 text-xs" style={{ borderColor: 'var(--df-border-subtle)', color: 'var(--df-text-secondary)' }}>
            <p className="font-semibold" style={{ color: 'var(--df-text-primary)' }}>{user.restaurantName}</p>
            {user.restaurantTagline && <p className="text-[11px]">{user.restaurantTagline}</p>}
            <p>{user.name} · {user.roles.join(', ')}</p>
          </div>
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3 sm:px-6" style={{ borderColor: 'var(--df-border-subtle)' }}>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>
              {user.restaurantName} · {roleLabel}
            </p>
            <h1 className="text-lg font-bold">{title}</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs sm:inline" style={{ color: 'var(--df-text-secondary)' }}>
              {user.name}
            </span>
            <Button variant="secondary" onClick={() => void logout()} className="shrink-0 gap-1.5 whitespace-nowrap">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 pb-20 sm:p-6 lg:pb-6">
          <div className="mx-auto min-w-0 max-w-5xl space-y-4">
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>{subtitle}</p>
                {idle ? (
                  <StatusPill tone={idle.pillTone} label={idle.pillLabel} />
                ) : (
                  <StatusPill
                    tone={probe.isSuccess ? 'success' : probe.isError ? 'danger' : 'warning'}
                    label={probe.isSuccess ? 'Authorized' : probe.isError ? 'Denied' : 'Verifying'}
                  />
                )}
              </div>
              <div className="mt-4">
                {idle && <StateBanner tone={idle.bannerTone} message={idle.message} />}
                {!idle && probe.isLoading && <StateBanner tone="info" message="Verifying server role and resource scope..." />}
                {!idle && probe.isError && <StateBanner tone="danger" message={probe.error.message} />}
                {!idle && probe.isSuccess && (
                  <StateBanner
                    tone="success"
                    message={
                      probe.data.station
                        ? `Authenticated ${workspaceLabel ?? probe.data.workspace} workspace · Station: ${probe.data.station.name}`
                        : `Authenticated ${workspaceLabel ?? probe.data.workspace} workspace · Actor verified by server`
                    }
                  />
                )}
              </div>
            </Panel>
            {children}
          </div>
        </main>

        {/* R04-H W01: every interactive section stays reachable below lg (no truncation); display-only
            future-milestone placeholders remain in the desktop sidebar only. */}
        {!hideSidebar && mobileNavItems.length > 0 && (
          <nav
            aria-label="Mobile workspace navigation"
            className="fixed inset-x-0 bottom-0 flex justify-around border-t bg-white py-2 lg:hidden"
            style={{ borderColor: 'var(--df-border-subtle)' }}
          >
            {mobileNavItems.map((item, index) => (
              <button
                // Index key: labels carry live counts, and a changing key would remount the focused button.
                key={index}
                type="button"
                onClick={item.onSelect}
                aria-current={item.active ? 'page' : undefined}
                className="flex min-h-[44px] min-w-0 flex-1 items-center justify-center whitespace-normal border-t-2 px-1 text-center text-[11px] leading-tight font-semibold"
                style={{
                  color: item.active ? 'var(--df-brand-primary)' : 'var(--df-text-secondary)',
                  borderColor: item.active ? 'var(--df-brand-primary)' : 'transparent',
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
