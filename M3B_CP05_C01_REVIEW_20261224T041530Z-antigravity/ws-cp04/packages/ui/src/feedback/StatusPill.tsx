export type SemanticTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export const TONE_STYLES: Record<SemanticTone, { bg: string; fg: string }> = {
  success: { bg: 'var(--df-success-surface)', fg: 'var(--df-success-text)' },
  warning: { bg: 'var(--df-warning-surface)', fg: 'var(--df-warning-text)' },
  danger: { bg: 'var(--df-danger-surface)', fg: 'var(--df-danger-text)' },
  info: { bg: 'var(--df-info-surface)', fg: 'var(--df-info-text)' },
  neutral: { bg: 'var(--df-neutral-surface)', fg: 'var(--df-neutral-text)' },
};

export interface StatusPillProps {
  tone: SemanticTone;
  label: string;
}

export function StatusPill({ tone, label }: StatusPillProps) {
  const colors = TONE_STYLES[tone];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
      style={{ backgroundColor: colors.bg, color: colors.fg }}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colors.fg }} />
      {label}
    </span>
  );
}
