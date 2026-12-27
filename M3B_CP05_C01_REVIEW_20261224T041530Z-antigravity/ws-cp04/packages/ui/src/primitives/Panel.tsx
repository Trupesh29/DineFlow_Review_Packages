import type { ReactNode } from 'react';

export interface PanelProps {
  children: ReactNode;
  className?: string;
}

export function Panel({ children, className = '' }: PanelProps) {
  return (
    <section
      className={`rounded-xl border p-6 ${className}`}
      style={{
        backgroundColor: 'var(--df-surface)',
        borderColor: 'var(--df-border-subtle)',
      }}
    >
      {children}
    </section>
  );
}
