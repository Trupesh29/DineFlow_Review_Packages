import type { StaffRoleKey } from '@dineflow/contracts';

export const STAFF_SESSION_COOKIE = 'df_staff_session';
export const STAFF_CSRF_COOKIE = 'df_csrf';
export const GUEST_SESSION_COOKIE = 'df_guest_session';
export const GUEST_CSRF_COOKIE = 'df_guest_csrf';
export const GUEST_BOOTSTRAP_COOKIE = 'df_guest_bootstrap';

export const PERMISSIONS = {
  SESSIONS_OPEN: 'sessions:open',
  SESSIONS_CLOSE: 'sessions:close',
  SESSIONS_CLOSE_UNPAID: 'sessions:close_unpaid',
  TABLES_MARK_CLEAN: 'tables:mark_clean',
  ORDERS_CONFIRM: 'orders:confirm',
  ORDERS_CANCEL_QUEUED: 'orders:cancel_queued',
  EXCEPTIONS_RESOLVE_PREP: 'exceptions:resolve_prep',
  KITCHEN_READ: 'kitchen:read',
  KITCHEN_OPERATE: 'kitchen:operate',
  KITCHEN_ALL_STATIONS: 'kitchen:all_stations',
  BILLING_READ: 'billing:read',
  BILLING_SETTLE: 'billing:settle',
  BILLING_REOPEN_CHECKOUT: 'billing:reopen_checkout',
  BILLING_REOPEN_FINALIZED: 'billing:reopen_finalized',
  BILLING_ADJUST: 'billing:adjust',
  BILLING_REVERSE_SETTLEMENT: 'billing:reverse_settlement',
  BILLING_SETTLE_HISTORICAL: 'billing:settle_historical',
  ANALYTICS_READ: 'analytics:read',
  ADMIN_MANAGE: 'admin:manage',
} as const;

export const ROLE_PERMISSION_MAP: Record<StaffRoleKey, readonly string[]> = {
  WAITER: [
    PERMISSIONS.SESSIONS_OPEN,
    PERMISSIONS.SESSIONS_CLOSE,
    PERMISSIONS.TABLES_MARK_CLEAN,
    PERMISSIONS.ORDERS_CONFIRM,
    PERMISSIONS.ORDERS_CANCEL_QUEUED,
  ],
  KITCHEN: [PERMISSIONS.KITCHEN_READ, PERMISSIONS.KITCHEN_OPERATE],
  CASHIER: [
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_SETTLE,
    PERMISSIONS.BILLING_REOPEN_CHECKOUT,
  ],
  MANAGER: [
    PERMISSIONS.SESSIONS_OPEN,
    PERMISSIONS.SESSIONS_CLOSE,
    PERMISSIONS.SESSIONS_CLOSE_UNPAID,
    PERMISSIONS.TABLES_MARK_CLEAN,
    PERMISSIONS.ORDERS_CONFIRM,
    PERMISSIONS.ORDERS_CANCEL_QUEUED,
    PERMISSIONS.EXCEPTIONS_RESOLVE_PREP,
    PERMISSIONS.KITCHEN_READ,
    PERMISSIONS.KITCHEN_ALL_STATIONS,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_SETTLE,
    PERMISSIONS.BILLING_REOPEN_CHECKOUT,
    PERMISSIONS.BILLING_REOPEN_FINALIZED,
    PERMISSIONS.BILLING_ADJUST,
    PERMISSIONS.BILLING_REVERSE_SETTLEMENT,
    PERMISSIONS.BILLING_SETTLE_HISTORICAL,
    PERMISSIONS.ANALYTICS_READ,
  ],
  OWNER: [
    PERMISSIONS.SESSIONS_OPEN,
    PERMISSIONS.SESSIONS_CLOSE,
    PERMISSIONS.SESSIONS_CLOSE_UNPAID,
    PERMISSIONS.TABLES_MARK_CLEAN,
    PERMISSIONS.ORDERS_CONFIRM,
    PERMISSIONS.ORDERS_CANCEL_QUEUED,
    PERMISSIONS.EXCEPTIONS_RESOLVE_PREP,
    PERMISSIONS.KITCHEN_READ,
    PERMISSIONS.KITCHEN_ALL_STATIONS,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_SETTLE,
    PERMISSIONS.BILLING_REOPEN_CHECKOUT,
    PERMISSIONS.BILLING_REOPEN_FINALIZED,
    PERMISSIONS.BILLING_ADJUST,
    PERMISSIONS.BILLING_REVERSE_SETTLEMENT,
    PERMISSIONS.BILLING_SETTLE_HISTORICAL,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.ADMIN_MANAGE,
  ],
};

export function resolveHomeRoute(roles: StaffRoleKey[]): string {
  if (roles.includes('OWNER') || roles.includes('MANAGER')) return '/owner';
  if (roles.includes('CASHIER')) return '/cashier';
  if (roles.includes('KITCHEN')) return '/kitchen';
  if (roles.includes('WAITER')) return '/waiter';
  return '/forbidden';
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}
