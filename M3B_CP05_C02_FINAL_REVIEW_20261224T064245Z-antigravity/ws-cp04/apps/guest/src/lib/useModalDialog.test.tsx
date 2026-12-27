import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useModalDialog } from './useModalDialog.ts';

function Dialog({ label, onClose, children }: { label: string; onClose: () => void; children?: React.ReactNode }) {
  const ref = useModalDialog(onClose);
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
      <button type="button" onClick={onClose}>
        Close {label}
      </button>
      {children}
      <button type="button">Last in {label}</button>
    </div>
  );
}

function Harness({ onCloseSpy }: { onCloseSpy?: () => void }) {
  const [open, setOpen] = useState<'none' | 'cart' | 'detail'>('none');
  return (
    <div>
      <main>
        <button type="button" onClick={() => setOpen('cart')}>
          View cart
        </button>
        <a href="#menu">Background link</a>
      </main>
      {open === 'cart' && (
        <Dialog
          label="cart"
          onClose={() => {
            onCloseSpy?.();
            setOpen('none');
          }}
        >
          <button type="button" onClick={() => setOpen('detail')}>
            Edit line
          </button>
        </Dialog>
      )}
      {open === 'detail' && <Dialog label="detail" onClose={() => setOpen('none')} />}
    </div>
  );
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('useModalDialog (R04-H G03)', () => {
  it('moves focus inside, contains Tab/Shift+Tab, inerts background and locks scroll', () => {
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'View cart' });
    trigger.focus();
    fireEvent.click(trigger);

    const close = screen.getByRole('button', { name: 'Close cart' });
    const last = screen.getByRole('button', { name: 'Last in cart' });
    expect(close).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByRole('main', { hidden: true })).toHaveAttribute('inert');

    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(close).toHaveFocus();

    // Focus escaping to the background is pulled back inside.
    screen.getByRole('link', { name: 'Background link', hidden: true }).focus();
    expect(close).toHaveFocus();
  });

  it('closes on Escape from any control, restores focus to the opener and releases inert/scroll lock', () => {
    const spy = vi.fn();
    render(<Harness onCloseSpy={spy} />);
    const trigger = screen.getByRole('button', { name: 'View cart' });
    trigger.focus();
    fireEvent.click(trigger);
    const edit = screen.getByRole('button', { name: 'Edit line' });
    edit.focus();
    fireEvent.keyDown(edit, { key: 'Escape' });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(screen.getByRole('main')).not.toHaveAttribute('inert');
    expect(document.body.style.overflow).toBe('');
  });

  it('cart-to-detail transition keeps one lock, then returns focus to the original opener', () => {
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'View cart' });
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Edit line' }));

    expect(screen.getByRole('dialog', { name: 'detail' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close detail' })).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('does not restore focus to a detached opener (e.g. cart bar removed after submission)', () => {
    function Detaching() {
      const [open, setOpen] = useState(false);
      const [showTrigger, setShowTrigger] = useState(true);
      return (
        <div>
          {showTrigger && (
            <button type="button" onClick={() => setOpen(true)}>
              Open
            </button>
          )}
          {open && (
            <Dialog
              label="cart"
              onClose={() => {
                setShowTrigger(false);
                setOpen(false);
              }}
            />
          )}
        </div>
      );
    }
    render(<Detaching />);
    const trigger = screen.getByRole('button', { name: 'Open' });
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Close cart' }));
    expect(trigger.isConnected).toBe(false);
    expect(document.activeElement).toBe(document.body);
    expect(document.body.style.overflow).toBe('');
  });
});
