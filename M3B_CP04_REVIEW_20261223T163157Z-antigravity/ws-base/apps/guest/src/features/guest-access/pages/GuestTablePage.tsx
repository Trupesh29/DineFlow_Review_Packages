import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { DineFlowApiError } from '@dineflow/api-client';
import type { GuestSessionStatusDto, MenuCategoryDto, MenuItemDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill } from '@dineflow/ui';
import { GuestShellLayout } from '../../../layouts/GuestShellLayout.tsx';
import { guestApi } from '../../../lib/api.ts';
import {
  clearPrivateGuestState,
  noteGuestCredential,
  removePrivateGuestQueries,
  retireEarlierVisits,
  rotateGuestCredential,
  runEpochGuardedGuestQuery,
} from '../../../lib/guestPrivacy.ts';
import { useGuestRealtime } from '../../../lib/realtime.ts';
import { refetchAfterChange } from '../../../lib/refetchAfterChange.ts';
import { hasPendingClaim, startOrdering } from '../../../lib/startOrdering.ts';
import { CartDrawer } from '../../cart/CartDrawer.tsx';
import { useSubmission } from '../../cart/submission.ts';
import { buildCartScopeKey, useGuestCartStore, type CartLineItem } from '../../cart/cartStore.ts';
import { DishDetailSheet } from '../../menu/DishDetailSheet.tsx';
import { GuestBillView } from '../../bill/GuestBillView.tsx';
import { GuestOrdersView } from '../../orders/GuestOrdersView.tsx';
import { GuestServiceView } from '../../service/GuestServiceView.tsx';

const EMPTY_CART: CartLineItem[] = [];

function formatRupees(paiseStr: string): string {
  const p = Number(paiseStr);
  return `₹${(p / 100).toFixed(p % 100 === 0 ? 0 : 2)}`;
}

function DishCard({
  item,
  canOrder,
  onSelect,
}: {
  item: MenuItemDto;
  canOrder: boolean;
  onSelect: (item: MenuItemDto) => void;
}) {
  const isPriceRequired = item.pricingStatus === 'PRICE_REQUIRED';
  const orderable = canOrder && item.available && !isPriceRequired;
  return (
    <Panel className="min-w-0 !p-4 sm:!p-6">
      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
        {item.imageKey && (
          <img
            src={item.imageKey}
            alt={item.name}
            loading="lazy"
            className="h-16 w-16 shrink-0 rounded-xl border object-cover sm:h-20 sm:w-20"
            style={{ borderColor: 'var(--df-border-subtle)' }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        )}
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="break-words font-bold leading-snug">{item.name}</h3>
            {isPriceRequired ? (
              <span className="max-w-full [&>span]:whitespace-normal">
                <StatusPill tone="warning" label="Ask staff for price" />
              </span>
            ) : (
              !item.available && (
                <span className="max-w-full [&>span]:whitespace-normal">
                  <StatusPill tone="neutral" label="Sold out" />
                </span>
              )
            )}
          </div>
          <p className="mt-0.5 break-words text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            {item.categoryName}
            {item.dietaryTags.length > 0 ? ` · ${item.dietaryTags.join(', ')}` : ''}
          </p>
          {item.description && (
            <p className="mt-1 break-words text-xs leading-relaxed" style={{ color: 'var(--df-text-secondary)' }}>
              {item.description}
            </p>
          )}
          {(item.variants.length > 0 || item.modifierGroups.length > 0) && (
            <p className="mt-1 break-words text-[11px]" style={{ color: 'var(--df-text-secondary)' }}>
              {item.variants.length > 0 ? `${item.variants.length} portions` : ''}
              {item.variants.length > 0 && item.modifierGroups.length > 0 ? ' · ' : ''}
              {item.modifierGroups.map((g) => `${g.name}: ${g.options.map((o) => o.name).join(' / ')}`).join(' · ')}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className="font-bold" style={{ color: 'var(--df-brand-primary)' }}>
            {isPriceRequired ? 'MRP' : formatRupees(item.basePriceMinor)}
          </span>
          {orderable && (
            <Button variant="secondary" onClick={() => onSelect(item)} aria-label={`Customize and add ${item.name}`}>
              + Add
            </Button>
          )}
        </div>
      </div>
    </Panel>
  );
}

export function GuestTablePage() {
  const { qrId = '' } = useParams();
  const qc = useQueryClient();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'MENU' | 'ORDERS' | 'SERVICE' | 'BILL'>('MENU');
  const [sheetItem, setSheetItem] = useState<MenuItemDto | null>(null);
  const [editingLine, setEditingLine] = useState<CartLineItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const autoPromoteAttemptedRef = useRef<string | null>(null);
  const isDemoShell = qrId === 'demo-table-05';

  const tableQuery = useQuery({
    queryKey: ['guest', 'table', qrId],
    queryFn: () => guestApi.resolvePublicTable(qrId),
    enabled: Boolean(qrId) && !isDemoShell,
    retry: false,
  });

  const menuQuery = useQuery({
    queryKey: ['guest', 'menu', qrId],
    queryFn: () => guestApi.getPublicMenu(qrId),
    enabled: Boolean(qrId) && !isDemoShell && tableQuery.isSuccess,
    retry: false,
  });

  const observedSessionId = tableQuery.data?.observedSessionId ?? null;
  const scopeKey = buildCartScopeKey(qrId, observedSessionId);
  const earlierOrder = useSubmission(scopeKey);
  /** An order whose outcome the guest has not yet settled keeps the cart bar up, even when empty. */
  const earlierOrderOpen = Boolean(earlierOrder && earlierOrder.state !== 'NOT_RECEIVED');
  const cartLines = useGuestCartStore((s) => s.cartsByScope[scopeKey]) ?? EMPTY_CART;
  const addOrMergeLine = useGuestCartStore((s) => s.addOrMergeLine);
  const replaceLine = useGuestCartStore((s) => s.replaceLine);
  const hadGuestAuthRef = useRef(false);

  const guestSessionQuery = useQuery<GuestSessionStatusDto | null>({
    queryKey: ['guest', 'session', observedSessionId],
    enabled: Boolean(observedSessionId) && !isDemoShell,
    retry: false,
    queryFn: async () => {
      const session = await runEpochGuardedGuestQuery(
        qc,
        async () => {
          const res = await guestApi.getGuestSession();
          if (res.observedSessionId !== observedSessionId) {
            removePrivateGuestQueries(qc);
            return null;
          }
          return res;
        },
        {
          visitScope: scopeKey,
          onUnauthorized: () => null,
          onStale: () => null,
        },
      );
      // Only an answer that survived the guard may set the token or record the credential.
      if (session) {
        if (session.csrfToken) guestApi.setCsrfToken(session.csrfToken);
        noteGuestCredential(scopeKey);
      }
      return session;
    },
  });

  useEffect(() => {
    if (observedSessionId) retireEarlierVisits(qrId, scopeKey);
  }, [qrId, observedSessionId, scopeKey]);

  const guestSession = guestSessionQuery.data ?? null;
  const guestBillQuery = useQuery({
    queryKey: ['guest', 'bill', observedSessionId],
    enabled: guestSession?.status === 'APPROVED' && !isDemoShell,
    retry: false,
    queryFn: () =>
      runEpochGuardedGuestQuery(qc, () => guestApi.getGuestBill(), {
        onStale: () => {
          throw new DineFlowApiError(401, 'SESSION_EXPIRED', 'Guest credential revoked during request.');
        },
      }),
  });
  const guestBillStatus = guestBillQuery.data?.status ?? null;
  const { connected: realtimeConnected } = useGuestRealtime({
    enabled: Boolean(guestSession) && !isDemoShell,
    reconnectKey: `${guestSession?.status ?? 'none'}:${observedSessionId ?? 'none'}`,
    observedSessionId,
  });

  const guestOrdersQuery = useQuery({
    queryKey: ['guest', 'orders', observedSessionId],
    enabled: Boolean(guestSession) && !isDemoShell,
    retry: false,
    queryFn: () =>
      runEpochGuardedGuestQuery(qc, () => guestApi.getGuestOrders(), {
        onUnauthorized: () => ({ orders: [] }),
        onStale: () => ({ orders: [] }),
      }),
  });

  const guestServiceRequestsQuery = useQuery({
    queryKey: ['guest', 'service-requests', observedSessionId],
    enabled: guestSession?.status === 'APPROVED' && !isDemoShell,
    retry: false,
    queryFn: () =>
      runEpochGuardedGuestQuery(qc, () => guestApi.getGuestServiceRequests(), {
        onUnauthorized: () => ({ sessionStatus: 'CLOSED' as const, requests: [] }),
        onStale: () => ({ sessionStatus: 'CLOSED' as const, requests: [] }),
      }),
  });

  // Clear all private UI, query caches, and persisted cart whenever session drops or table becomes inactive
  useEffect(() => {
    if (guestSession) {
      hadGuestAuthRef.current = true;
      return;
    }
    const tableInactive = tableQuery.data?.hasActiveSession === false;
    const hasCartData = Object.keys(useGuestCartStore.getState().cartsByScope).length > 0;
    const hasPrivateCache = qc.getQueryCache().findAll({ queryKey: ['guest'] }).some((q) => {
      const k = q.queryKey[1];
      return k === 'orders' || k === 'service-requests' || k === 'bill' || k === 'receipt';
    });
    const lostAccess = hadGuestAuthRef.current;
    if (lostAccess || (tableInactive && (hasCartData || hasPrivateCache))) {
      hadGuestAuthRef.current = false;
      setCartOpen(false);
      setSheetItem(null);
      setEditingLine(null);
      clearPrivateGuestState(qc, { clearCart: true });
      // Cleared first, asked afterwards: another tab may only have renewed this browser's access.
      if (lostAccess) void refetchAfterChange(qc, ['guest', 'session']);
    }
  }, [guestSession, tableQuery.data?.hasActiveSession, qc]);

  // Revalidate visit & session immediately on browser history Back/Forward (pageshow / bfcache) or tab focus
  useEffect(() => {
    if (isDemoShell) return;
    const revalidateOnRestore = () => {
      if (document.visibilityState === 'hidden') return;
      void qc.invalidateQueries({ queryKey: ['guest', 'table', qrId] });
      void qc.invalidateQueries({ queryKey: ['guest', 'session'] });
      void qc.invalidateQueries({ queryKey: ['guest', 'orders'] });
      void qc.invalidateQueries({ queryKey: ['guest', 'service-requests'] });
      void qc.invalidateQueries({ queryKey: ['guest', 'bill'] });
      void qc.invalidateQueries({ queryKey: ['guest', 'receipt'] });
    };
    window.addEventListener('pageshow', revalidateOnRestore);
    document.addEventListener('visibilitychange', revalidateOnRestore);
    return () => {
      window.removeEventListener('pageshow', revalidateOnRestore);
      document.removeEventListener('visibilitychange', revalidateOnRestore);
    };
  }, [qc, qrId, isDemoShell]);

  // Auto-promote when staff verifies provisional browser
  useEffect(() => {
    if (
      guestSession?.status === 'PROVISIONAL' &&
      guestSession.promotionReady &&
      autoPromoteAttemptedRef.current !== guestSession.correlationRef
    ) {
      autoPromoteAttemptedRef.current = guestSession.correlationRef;
      void rotateGuestCredential(qc, () => guestApi.promoteGuest(guestSession.csrfToken)).catch(() => {
        // User can retry via the button in GuestOrdersView
      });
    }
  }, [guestSession, qc]);

  // Bounded fallback polling only when realtime socket is disconnected and provisional/pending state exists
  const hasPendingOrder = (guestOrdersQuery.data?.orders ?? []).some((o) => o.decisionStatus === 'PENDING');
  const shouldPoll = Boolean(
    !realtimeConnected && guestSession && (guestSession.status === 'PROVISIONAL' || hasPendingOrder),
  );

  useEffect(() => {
    if (!shouldPoll) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void qc.invalidateQueries({ queryKey: ['guest', 'session', observedSessionId] });
        void qc.invalidateQueries({ queryKey: ['guest', 'orders', observedSessionId] });
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [shouldPoll, observedSessionId, qc]);

  useEffect(() => {
    if (tableQuery.data) {
      document.title = `${tableQuery.data.restaurantName} · DineFlow`;
    }
  }, [tableQuery.data]);

  const startMutation = useMutation({
    mutationFn: (sessionId: string) =>
      startOrdering(qc, { qrId, observedSessionId: sessionId, scopeKey: buildCartScopeKey(qrId, sessionId) }),
  });
  // What happened to one visit's request says nothing about the next.
  const startError = startMutation.variables === observedSessionId ? (startMutation.error?.message ?? null) : null;

  // Preserve M1 foundation/auth regression route probe without bypassing real QR resolution
  if (isDemoShell) {
    return (
      <GuestShellLayout
        heading="Guest Table Shell (demo-table-05)"
        routeNote="Customer QR route (/guest/table/:qrId). Scan a real restaurant table QR to browse the menu."
      />
    );
  }

  if (tableQuery.isLoading) {
    return (
      <main data-experience="hospitality" className="min-h-screen p-4" style={{ backgroundColor: 'var(--df-canvas-hospitality)' }}>
        <div className="mx-auto max-w-lg pt-8">
          <Panel>
            <StateBanner tone="info" message="Loading table and restaurant menu..." />
          </Panel>
        </div>
      </main>
    );
  }

  if (tableQuery.isError || !tableQuery.data) {
    const err = tableQuery.error as DineFlowApiError | null;
    return (
      <main data-experience="hospitality" className="min-h-screen p-4" style={{ backgroundColor: 'var(--df-canvas-hospitality)', color: 'var(--df-text-primary)', fontFamily: 'var(--df-font-ui)' }}>
        <div className="mx-auto max-w-lg pt-8">
          <Panel>
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>
              DineFlow · Table QR
            </p>
            <h1 className="mt-1 text-xl font-bold">Invalid or unavailable table QR</h1>
            <div className="mt-3">
              <StateBanner tone="danger" message={err?.message ?? 'This QR code is not active. Please ask your waiter for assistance.'} />
            </div>
          </Panel>
        </div>
      </main>
    );
  }

  const tableInfo = tableQuery.data;
  const isClosing =
    tableInfo.sessionStatus === 'CLOSING' ||
    guestSession?.sessionStatus === 'CLOSING' ||
    guestServiceRequestsQuery.data?.sessionStatus === 'CLOSING';
  const canOrder =
    tableInfo.hasActiveSession &&
    !isClosing &&
    tableInfo.sessionStatus === 'OPEN' &&
    (!tableInfo.requiresReplacement || guestSession?.status === 'APPROVED');

  const heldElsewhere = tableInfo.requiresReplacement && !hasPendingClaim(scopeKey);

  const cartItemCount = cartLines.reduce((sum, l) => sum + l.quantity, 0);
  const cartSubtotalMinor = cartLines.reduce(
    (sum, l) => sum + BigInt(l.unitPriceMinor) * BigInt(l.quantity),
    0n,
  );
  const ordersList = guestOrdersQuery.data?.orders ?? [];

  const menu = menuQuery.data;
  const categories = menu?.categories ?? [];
  const allItems = menu?.items ?? [];
  const trimmedSearch = search.trim().toLowerCase();
  const items = allItems.filter((item) => {
    if (selectedCategoryId !== 'ALL' && item.categoryId !== selectedCategoryId) return false;
    if (
      trimmedSearch &&
      !item.name.toLowerCase().includes(trimmedSearch) &&
      !(item.description ?? '').toLowerCase().includes(trimmedSearch) &&
      !item.categoryName.toLowerCase().includes(trimmedSearch)
    ) {
      return false;
    }
    return true;
  });

  const groupedSections: Array<{ category: MenuCategoryDto; items: MenuItemDto[] }> =
    selectedCategoryId === 'ALL' && !trimmedSearch
      ? categories
          .map((category) => ({
            category,
            items: allItems.filter((item) => item.categoryId === category.id),
          }))
          .filter((sec) => sec.items.length > 0)
      : [];

  return (
    <main
      data-experience="hospitality"
      className="min-h-screen px-4 pb-28 pt-6 sm:px-6"
      style={{ backgroundColor: 'var(--df-canvas-hospitality)', color: 'var(--df-text-primary)', fontFamily: 'var(--df-font-ui)' }}
    >
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--df-brand-primary)' }}>
            WELCOME TO
          </p>
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl" style={{ fontFamily: 'var(--df-font-editorial)' }}>
            {tableInfo.restaurantName}
          </h1>
          {tableInfo.restaurantTagline && (
            <p className="mt-0.5 text-sm font-medium" style={{ color: 'var(--df-text-secondary)' }}>
              {tableInfo.restaurantTagline}
            </p>
          )}
          <p className="mt-1 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            Table {tableInfo.tableNumber} · {tableInfo.areaName}
          </p>
        </header>

        <div className="mx-auto max-w-2xl space-y-3">
          {!tableInfo.hasActiveSession ? (
            <StateBanner
              tone="warning"
              message="This table is not open for ordering yet. You can browse our menu while staff prepares your table."
            />
          ) : isClosing && guestBillStatus === 'SETTLED' ? (
            <StateBanner
              tone="success"
              message="Payment recorded and receipt available. Food ordering for this visit is closed."
            />
          ) : isClosing && guestBillStatus === 'FINALIZED' ? (
            <StateBanner
              tone="info"
              message="Bill finalized and ready for payment. Additional food ordering remains paused."
            />
          ) : isClosing ? (
            <StateBanner
              tone="info"
              message="Bill preparation is underway. Additional food ordering is paused."
            />
          ) : guestSession?.status === 'PROVISIONAL' ? (
            <StateBanner
              tone="warning"
              message={`Waiting for waiter verification · Reference ${guestSession.correlationRef}`}
            />
          ) : guestSession?.status === 'APPROVED' ? (
            <StateBanner
              tone="success"
              message="Verified table access active. Browse, order, and track your dishes below."
            />
          ) : (
            <StateBanner
              tone="success"
              message="Your table is active. Explore our menu while our team assists you."
            />
          )}

          {observedSessionId && tableInfo.sessionStatus === 'OPEN' && !isClosing && guestSession?.status !== 'APPROVED' && (heldElsewhere || !guestSession) && (
            <Panel>
              <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                {heldElsewhere
                  ? 'Another browser is currently approved for ordering at this table. You can still browse the menu. To order from this phone instead, please ask your waiter.'
                  : 'To order from this phone, press Start Ordering. One phone orders for the whole table, and our team confirms every order.'}
              </p>
              <div className="mt-2 space-y-2">
                {startError && <StateBanner tone="danger" message={startError} />}
                {heldElsewhere ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      startMutation.reset();
                      void qc.invalidateQueries({ queryKey: ['guest', 'table', qrId] });
                      void qc.invalidateQueries({ queryKey: ['guest', 'session'] });
                    }}
                  >
                    Check again
                  </Button>
                ) : (
                  <Button disabled={startMutation.isPending} onClick={() => startMutation.mutate(observedSessionId)}>
                    {startMutation.isPending ? 'Starting...' : 'Start Ordering'}
                  </Button>
                )}
              </div>
            </Panel>
          )}
        </div>

        <div className="mx-auto grid max-w-md grid-cols-4 gap-1 print:hidden">
          <Button
            variant={activeTab === 'MENU' ? 'primary' : 'secondary'}
            className="min-w-0 !px-1.5 text-xs sm:!px-3 sm:text-sm"
            onClick={() => setActiveTab('MENU')}
          >
            Menu
          </Button>
          <Button
            variant={activeTab === 'ORDERS' ? 'primary' : 'secondary'}
            className="min-w-0 truncate !px-1.5 text-xs sm:!px-3 sm:text-sm"
            onClick={() => setActiveTab('ORDERS')}
          >
            Orders{ordersList.length > 0 ? ` (${ordersList.length})` : ''}
          </Button>
          <Button
            variant={activeTab === 'SERVICE' ? 'primary' : 'secondary'}
            className="min-w-0 !px-1.5 text-xs sm:!px-3 sm:text-sm"
            onClick={() => setActiveTab('SERVICE')}
          >
            Service
          </Button>
          <Button
            variant={activeTab === 'BILL' ? 'primary' : 'secondary'}
            className="min-w-0 !px-1.5 text-xs sm:!px-3 sm:text-sm"
            onClick={() => setActiveTab('BILL')}
          >
            Bill
          </Button>
        </div>

        {activeTab === 'BILL' ? (
          <div className="mx-auto max-w-2xl">
            <GuestBillView
              guestSession={guestSession}
              observedSessionId={observedSessionId}
            />
          </div>
        ) : activeTab === 'ORDERS' ? (
          <div className="mx-auto max-w-2xl">
            <GuestOrdersView
              guestSession={guestSession}
              orders={ordersList}
              isLoading={guestOrdersQuery.isLoading}
              onRecoverSession={() => {
                void qc.invalidateQueries({ queryKey: ['guest', 'session', observedSessionId] });
                void qc.invalidateQueries({ queryKey: ['guest', 'orders', observedSessionId] });
              }}
            />
          </div>
        ) : activeTab === 'SERVICE' ? (
          <div className="mx-auto max-w-2xl">
            <GuestServiceView
              guestSession={guestSession}
              observedSessionId={observedSessionId}
              requests={guestServiceRequestsQuery.data?.requests ?? []}
              sessionStatus={guestServiceRequestsQuery.data?.sessionStatus ?? guestSession?.sessionStatus ?? 'OPEN'}
              isLoading={guestServiceRequestsQuery.isLoading}
            />
          </div>
        ) : (
        <div className="md:grid md:grid-cols-[220px_1fr] md:items-start md:gap-6">
          {/* Desktop category rail */}
          <aside className="hidden md:sticky md:top-4 md:block">
            <Panel>
              <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
                Categories
              </h2>
              <nav aria-label="Menu categories" className="mt-2 space-y-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId('ALL')}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition-colors"
                  style={
                    selectedCategoryId === 'ALL'
                      ? { backgroundColor: 'var(--df-brand-primary)', color: '#FFFFFF' }
                      : { color: 'var(--df-text-primary)' }
                  }
                >
                  <span>All</span>
                  <span>{allItems.length}</span>
                </button>
                {categories.map((cat) => {
                  const count = allItems.filter((i) => i.categoryId === cat.id).length;
                  const active = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors"
                      style={
                        active
                          ? { backgroundColor: 'var(--df-brand-primary)', color: '#FFFFFF' }
                          : { color: 'var(--df-text-secondary)' }
                      }
                    >
                      <span className="truncate pr-2">{cat.name}</span>
                      <span className="shrink-0">{count}</span>
                    </button>
                  );
                })}
              </nav>
            </Panel>
          </aside>

          <div className="w-full min-w-0 space-y-4">
            <div className="space-y-2.5">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search our menu..."
                aria-label="Search menu"
                className="w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm"
                style={{ borderColor: 'var(--df-border-subtle)' }}
              />

              {/* Mobile horizontal scrollable category pills */}
              <div
                role="navigation"
                aria-label="Mobile menu categories"
                className="flex gap-2 overflow-x-auto pb-1 md:hidden"
              >
                <Button
                  variant={selectedCategoryId === 'ALL' ? 'primary' : 'secondary'}
                  className="shrink-0 whitespace-nowrap"
                  onClick={() => setSelectedCategoryId('ALL')}
                >
                  All
                </Button>
                {categories.map((cat) => (
                  <Button
                    key={cat.id}
                    variant={selectedCategoryId === cat.id ? 'primary' : 'secondary'}
                    className="shrink-0 whitespace-nowrap"
                    onClick={() => setSelectedCategoryId(cat.id)}
                  >
                    {cat.name}
                  </Button>
                ))}
              </div>
            </div>

            <section aria-label="Explore our menu" className="space-y-5">
              <h2 className="text-base font-bold">Explore our menu</h2>
              {menuQuery.isLoading ? (
                <StateBanner tone="info" message="Loading dishes..." />
              ) : menuQuery.isError && !menu ? (
                <div className="space-y-2">
                  <StateBanner tone="danger" message="We couldn't load the menu. Check your connection and try again." />
                  <Button variant="secondary" onClick={() => void menuQuery.refetch()}>
                    Retry menu
                  </Button>
                </div>
              ) : items.length === 0 ? (
                <StateBanner tone="info" message="No dishes match your filter." />
              ) : groupedSections.length > 0 ? (
                groupedSections.map((section) => (
                  <div key={section.category.id} className="space-y-2.5">
                    <div className="flex items-baseline justify-between border-b pb-1.5" style={{ borderColor: 'var(--df-border-subtle)' }}>
                      <h3 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--df-brand-primary)' }}>
                        {section.category.name}
                      </h3>
                      <span className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                        {section.items.length} items
                      </span>
                    </div>
                    <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,23rem),1fr))]">
                      {section.items.map((item) => (
                        <DishCard
                          key={item.id}
                          item={item}
                          canOrder={canOrder}
                          onSelect={(selected) => {
                            setEditingLine(null);
                            setSheetItem(selected);
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,23rem),1fr))]">
                  {items.map((item) => (
                    <DishCard
                      key={item.id}
                      item={item}
                      canOrder={canOrder}
                      onSelect={(selected) => {
                        setEditingLine(null);
                        setSheetItem(selected);
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
        )}

        <footer className="pt-2 text-center text-[11px]" style={{ color: 'var(--df-text-secondary)' }}>
          Menu prices exclude {((tableInfo.taxPolicy.demoCgstBps + tableInfo.taxPolicy.demoSgstBps) / 100).toFixed(0)}% demo tax.
        </footer>
      </div>

      {(cartItemCount > 0 || earlierOrderOpen) && observedSessionId && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 px-4 py-3 backdrop-blur" style={{ borderColor: 'var(--df-border-subtle)' }}>
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <div>
              {cartItemCount > 0 ? (
                <>
                  <p className="text-xs font-semibold" style={{ color: 'var(--df-text-secondary)' }}>
                    {cartItemCount} {cartItemCount === 1 ? 'item' : 'items'} in cart
                  </p>
                  <p className="text-base font-bold" style={{ color: 'var(--df-brand-primary)' }}>
                    {formatRupees(cartSubtotalMinor.toString())} + tax
                  </p>
                </>
              ) : (
                <p className="text-sm font-semibold">Your earlier order needs your attention</p>
              )}
            </div>
            <Button onClick={() => setCartOpen(true)}>
              {cartItemCount > 0 ? <>View cart &amp; submit</> : 'Review order'}
            </Button>
          </div>
        </div>
      )}

      {sheetItem && (
        <DishDetailSheet
          item={sheetItem}
          canOrder={canOrder}
          initialLine={editingLine}
          onClose={() => {
            setSheetItem(null);
            setEditingLine(null);
          }}
          onConfirm={(linePayload) => {
            if (editingLine) {
              replaceLine(scopeKey, editingLine.lineKey, linePayload);
            } else {
              addOrMergeLine(scopeKey, linePayload);
            }
            setSheetItem(null);
            setEditingLine(null);
          }}
        />
      )}

      {cartOpen && observedSessionId && (
        <CartDrawer
          qrId={qrId}
          observedSessionId={observedSessionId}
          scopeKey={scopeKey}
          guestSession={guestSession}
          menuItems={allItems}
          start={{ run: () => startMutation.mutate(observedSessionId), pending: startMutation.isPending, error: startError }}
          onClose={() => setCartOpen(false)}
          onEditLine={(line) => {
            const found = allItems.find((m) => m.id === line.menuItemId);
            if (found) {
              setCartOpen(false);
              setEditingLine(line);
              setSheetItem(found);
            }
          }}
          onSubmitted={() => {
            setCartOpen(false);
            setActiveTab('ORDERS');
          }}
        />
      )}
    </main>
  );
}
