import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { TONE_STYLES, type SemanticTone } from './StatusPill.js';

export interface StateBannerProps {
  tone: Exclude<SemanticTone, 'neutral'>;
  message: string;
}

const TONE_ICON = {
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
  info: Info,
};

export function StateBanner({ tone, message }: StateBannerProps) {
  const colors = TONE_STYLES[tone];
  const Icon = TONE_ICON[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className="flex items-center gap-2 rounded-lg border-l-4 px-3 py-2 text-sm"
      style={{
        backgroundColor: colors.bg,
        color: colors.fg,
        borderLeftColor: colors.fg,
      }}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
