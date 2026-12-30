'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { configService } from '@/services/config.service';
import type { SelectOption } from '@/components/ui';

/**
 * Branch options for pickers/filters. Primary source is the backend
 * `/config/branches` directory (scope-filtered server-side: GLOBAL users get
 * every active branch, others only their granted branches). If that call fails
 * (e.g. an older backend without the endpoint) we fall back to the branch ids
 * present in the user's own scope grants so forms still degrade gracefully.
 */
export function useBranchOptions(): { options: SelectOption[]; loading: boolean; hasGlobalScope: boolean } {
  const { session } = useAuth();
  const [options, setOptions] = useState<SelectOption[]>([]);
  const [loading, setLoading] = useState(true);

  const scopeFallback = useMemo<SelectOption[]>(() => {
    const branchIds = session?.scopes?.branchIds ?? [];
    const seen = new Set<string>();
    const out: SelectOption[] = [];
    for (const branchId of branchIds) {
      if (branchId && !seen.has(branchId)) {
        seen.add(branchId);
        out.push({ value: branchId, label: branchId });
      }
    }
    return out;
  }, [session]);

  const hasGlobalScope = useMemo(() => session?.scopes?.global === true, [session]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    configService
      .branches()
      .then((rows) => {
        if (!active) return;
        setOptions(
          rows.map((b) => ({
            value: b.id,
            label: b.city ? `${b.name} — ${b.city}` : b.name,
          })),
        );
      })
      .catch(() => {
        if (active) setOptions(scopeFallback);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [scopeFallback]);

  return { options, loading, hasGlobalScope };
}
