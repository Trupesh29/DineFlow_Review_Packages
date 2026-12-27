import type { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
}

export function Button({ variant = 'primary', className = '', style, ...rest }: ButtonProps) {
  const isPrimary = variant === 'primary';
  return (
    <button
      {...rest}
      className={`inline-flex min-h-[40px] items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      style={{
        backgroundColor: isPrimary ? 'var(--df-brand-primary)' : 'var(--df-surface)',
        color: isPrimary ? '#ffffff' : 'var(--df-text-primary)',
        border: isPrimary ? '1px solid transparent' : '1px solid var(--df-border-control)',
        ...style,
      }}
    />
  );
}
