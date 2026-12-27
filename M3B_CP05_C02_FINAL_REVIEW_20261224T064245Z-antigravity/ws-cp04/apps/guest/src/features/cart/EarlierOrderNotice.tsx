import { Button, StateBanner } from '@dineflow/ui';
import { isUnsettled, type SentLine, type Submission } from './submission.ts';

const listed = (lines: SentLine[]) => lines.map((l) => `${l.quantity} × ${l.name}`).join(', ');
const NOT_SERVED: Record<string, string> = { REJECTED: 'rejected', WITHDRAWN: 'withdrawn', EXPIRED: 'expired' };

/** What the guest is told, and asked, about an order whose answer did not arrive. */
export function EarlierOrderNotice({
  submission,
  sending,
  cartChanged,
  hasCartItems,
  checking,
  canCheck,
  onCheck,
  onAcknowledge,
  onRemoveRest,
}: {
  submission: Submission | null;
  sending: boolean;
  cartChanged: boolean;
  hasCartItems: boolean;
  checking: boolean;
  canCheck: boolean;
  onCheck: () => void;
  onAcknowledge: () => void;
  onRemoveRest: () => void;
}) {
  if (!submission) return null;

  if (isUnsettled(submission)) {
    if (sending) return <StateBanner tone="info" message="Sending your order…" />;
    return (
      <div className="mt-4 space-y-2">
        <StateBanner
          tone="warning"
          message={`We could not confirm your earlier order (${listed(submission.lines)}). It may already have reached the kitchen.${
            cartChanged ? ' Your cart has changed since, so we check that order before sending anything else.' : ''
          }`}
        />
        <Button variant="secondary" disabled={checking || !canCheck} onClick={onCheck}>
          Check earlier order
        </Button>
      </div>
    );
  }

  if (submission.state === 'NOT_RECEIVED') {
    return (
      <div className="mt-4">
        <StateBanner
          tone="info"
          message="Your earlier order was not received and will not be placed. Check your cart and submit when ready."
        />
      </div>
    );
  }

  if (submission.state === 'UNVERIFIABLE') {
    const sent = submission.lines.length ? ` (${listed(submission.lines)})` : '';
    return (
      <div className="mt-4 space-y-2">
        <StateBanner
          tone="warning"
          message={`We cannot check your earlier order${sent} from this phone. Please ask a member of staff whether it arrived before ordering again.`}
        />
        <Button variant="secondary" onClick={onAcknowledge}>
          I have checked with staff
        </Button>
      </div>
    );
  }

  const outcome = NOT_SERVED[submission.decisionStatus];
  const askAboutRest = !outcome && hasCartItems;
  return (
    <div className="mt-4 space-y-2">
      <StateBanner
        tone={outcome ? 'warning' : 'success'}
        message={[
          `Your earlier order was received: ${submission.orderNumber}, ${listed(submission.lines)}.`,
          outcome ? `It was ${outcome}, so nothing from it is being prepared. Your cart is unchanged.` : '',
          askAboutRest ? 'What is still in your cart has not been sent. Do you want to order it as well?' : '',
          submission.signInFailed
            ? 'This phone could not be signed back in; ask a member of staff about its progress.'
            : '',
        ]
          .filter(Boolean)
          .join(' ')}
      />
      {askAboutRest ? (
        <div className="flex flex-wrap gap-2">
          <Button onClick={onAcknowledge}>Yes, order these too</Button>
          <Button variant="secondary" onClick={onRemoveRest}>
            Remove them
          </Button>
        </div>
      ) : (
        <Button variant="secondary" onClick={onAcknowledge}>
          OK
        </Button>
      )}
    </div>
  );
}
