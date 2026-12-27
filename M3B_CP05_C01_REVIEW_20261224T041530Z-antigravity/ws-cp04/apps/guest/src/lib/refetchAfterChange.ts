import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Refetch after a known change. `invalidateQueries` alone reuses a first fetch that is still in
 * flight (TanStack only replaces a fetch once data exists), and that answer may predate the change.
 */
export async function refetchAfterChange(qc: QueryClient, queryKey: QueryKey): Promise<void> {
  await qc.cancelQueries({ queryKey });
  await qc.invalidateQueries({ queryKey });
}
