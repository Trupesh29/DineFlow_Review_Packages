import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App.tsx';

describe('OperationsTest App', () => {
  it('renders heading and database-backed list', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ id: '1', label: 'Ops row', createdAt: new Date().toISOString() }],
    }));
    render(<App />);
    expect(screen.getByText('Database-backed records')).toBeInTheDocument();
    expect(await screen.findByText('Ops row')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
