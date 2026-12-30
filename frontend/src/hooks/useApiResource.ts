'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/lib/api-error';

export interface ApiResourceState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  /** Re-run the fetch (e.g. from a retry button). */
  reload: () => void;
}

/**
 * Declarative data fetch with loading/error/data states and an abortable
 * lifecycle. Re-runs when `deps` change. Errors are normalized to `ApiError`
 * so callers can branch on `.code` / `.isForbidden` / `.isAuthError`.
 *
 * Pass a `fetcher` that accepts an AbortSignal; stale responses are discarded.
 */
export function useApiResource<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  deps: any[] = [],
): ApiResourceState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);

    fetcher(controller.signal)
      .then((result) => {
        if (!active) return;
        setData(result);
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return;
        const apiErr =
          err instanceof ApiError
            ? err
            : new ApiError({ code: 'INTERNAL_ERROR', message: 'Unexpected error.', status: 0 });
        // A definitive auth failure is handled globally (redirect to login); do
        // not also surface it as an inline error state.
        if (!apiErr.isAuthError) setError(apiErr);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce, ...deps]);

  return { data, error, loading, reload };
}
