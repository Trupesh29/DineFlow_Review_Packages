import { useCallback, useState } from 'react';

/**
 * Tracks in-flight mutation IDs per row/card so busy state stays scoped
 * cleanly to the active item instead of disabling unrelated list items.
 */
export function usePendingIds() {
  const [counts, setCounts] = useState<Record<string, number>>({});

  const start = useCallback((id: string) => {
    setCounts((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  }, []);

  const stop = useCallback((id: string) => {
    setCounts((prev) => {
      const nextCount = (prev[id] ?? 0) - 1;
      if (nextCount > 0) {
        return { ...prev, [id]: nextCount };
      }
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  }, []);

  const isPendingId = useCallback((id: string) => Boolean(counts[id]), [counts]);

  return { start, stop, isPendingId };
}
