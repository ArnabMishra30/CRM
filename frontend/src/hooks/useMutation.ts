'use client';

import { useCallback, useState } from 'react';
import { ApiError } from '@/lib/api-error';
import { useToast } from '@/components/ui/Toast';

export interface UseMutationOptions<TArgs extends unknown[], TResult> {
  /** Toast shown on success (string or a function of the result). */
  successMessage?: string | ((result: TResult) => string);
  /** Called after a successful run (e.g. to refresh a list or close a dialog). */
  onSuccess?: (result: TResult, ...args: TArgs) => void;
  /** Return true to suppress the default error toast (handle inline instead). */
  onError?: (error: ApiError) => boolean | void;
}

export interface MutationState<TArgs extends unknown[], TResult> {
  run: (...args: TArgs) => Promise<TResult | undefined>;
  loading: boolean;
  error: ApiError | null;
}

/**
 * Wraps a write/action call with loading state, success toast and normalized
 * error handling. Field-level validation errors are surfaced to the caller via
 * the returned `error` (an ApiError) so forms can render them inline.
 */
export function useMutation<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  options: UseMutationOptions<TArgs, TResult> = {},
): MutationState<TArgs, TResult> {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const run = useCallback(
    async (...args: TArgs) => {
      setLoading(true);
      setError(null);
      try {
        const result = await fn(...args);
        if (options.successMessage) {
          const msg =
            typeof options.successMessage === 'function' ? options.successMessage(result) : options.successMessage;
          toast.success(msg);
        }
        options.onSuccess?.(result, ...args);
        return result;
      } catch (err) {
        const apiErr =
          err instanceof ApiError ? err : new ApiError({ code: 'INTERNAL_ERROR', message: 'Unexpected error.', status: 0 });
        setError(apiErr);
        const handled = options.onError?.(apiErr);
        if (!handled && !apiErr.isAuthError) {
          const { title, message } = apiErr.toToast();
          toast.error(title, message);
        }
        return undefined;
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fn, toast],
  );

  return { run, loading, error };
}
