/**
 * Some non-paginated collection endpoints return their array wrapped in a named
 * key inside `data` (e.g. `{ skills: [...] }`, `{ roles: [...] }`), while
 * paginated list endpoints return a bare array with separate pagination meta.
 * This helper normalizes both shapes to a plain array so services can expose a
 * clean `T[]` regardless of which convention a given endpoint uses.
 */
export function pluckArray<T>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const named = (data as Record<string, unknown>)[key];
    if (Array.isArray(named)) return named as T[];
    // Fallback: the first array-valued property (these endpoints wrap exactly one).
    for (const value of Object.values(data as Record<string, unknown>)) {
      if (Array.isArray(value)) return value as T[];
    }
  }
  return [];
}
