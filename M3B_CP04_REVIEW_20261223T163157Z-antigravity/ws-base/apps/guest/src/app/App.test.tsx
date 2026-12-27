import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App.tsx';

describe('Guest Foundation Shell', () => {
  it('renders public root shell and verifies API readiness state', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ status: 'ready', database: 'up', timestamp: new Date().toISOString() }),
      }),
    );

    render(<App />);
    expect(screen.getByText('Every table. Every order. One flow.')).toBeInTheDocument();
    expect(await screen.findByText('Connected to API (DB: up)')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
