import { useQuery } from '@tanstack/react-query';
import type { OrderDecisionStatusDto, OrderDto } from '@dineflow/contracts';
import { Button, StateBanner } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';

const NOTHING = 'Nothing from it will be prepared or charged.';
const POS = 'If the guests still want it, you can now enter it in POS.';
/** Only an outcome the server has on record may suggest entering the order again; anything else would risk a duplicate. */
const DECIDED: Partial<Record<OrderDecisionStatusDto, { tone: 'success' | 'info' | 'warning'; text: string }>> = {
  REJECTED: { tone: 'success', text: `was rejected. ${NOTHING} ${POS}` },
  EXPIRED: { tone: 'success', text: `has expired. ${NOTHING} ${POS}` },
  WITHDRAWN: { tone: 'info', text: `was withdrawn by the guest. ${NOTHING}` },
  ACCEPTED: { tone: 'warning', text: 'was accepted and is already with the kitchen. Do not enter it in POS.' },
};

/**
 * Guides staff through an order that cannot be accepted because its phone was never verified. Follows the order until the
 * server says what became of it, whoever decided it and whether or not the answer to this screen's own request arrived.
 */
export function UnverifiedOrderNotice({ order, onDone }: { order: OrderDto; onDone: () => void }) {
  const query = useQuery({
    queryKey: ['staff', 'orders', 'VISIT', order.sessionId],
    queryFn: () => opsApi.getStaffOrders({ sessionId: order.sessionId }),
    retry: false,
  });
  const status = query.data?.orders.find((o) => o.id === order.id)?.decisionStatus;
  const decided = status && DECIDED[status];
  const name = `Order ${order.displayNumber} for Table ${order.tableNumber}`;
  if (!decided) {
    return (
      <StateBanner
        tone="warning"
        message={`${name} came from a phone that was never verified, so it cannot be accepted. Reject it first. Do not enter it in POS until this message says the order is closed.`}
      />
    );
  }
  return (
    <div className="space-y-2">
      <StateBanner tone={decided.tone} message={`${name} ${decided.text}`} />
      <Button variant="secondary" onClick={onDone}>
        Done
      </Button>
    </div>
  );
}
