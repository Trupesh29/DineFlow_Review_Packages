import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App.tsx';

describe('Operations Auth & Shell Foundation', () => {
  it('redirects unauthenticated /ops/ to Sign in to DineFlow without flashing protected content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' } }),
      }),
    );

    window.history.pushState({}, '', '/ops/');
    render(<App />);
    expect(await screen.findByText('Sign in to DineFlow')).toBeInTheDocument();
    expect(screen.queryByText('Service workspace')).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
