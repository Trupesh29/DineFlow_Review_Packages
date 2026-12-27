import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App.tsx';

describe('GuestTest App', () => {
  it('renders form and loads mocked test records', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ id: '1', label: 'Mocked row', createdAt: new Date().toISOString() }],
    }));
    render(<App />);
    expect(screen.getByText('Guest Test — Create a test record')).toBeInTheDocument();
    expect(await screen.findByText('Mocked row')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
