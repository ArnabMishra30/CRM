/**
 * Generate a client request-correlation id. Sent as `X-Request-Id` so a single
 * user action can be traced across frontend logs and backend logs (the backend
 * echoes it back and also returns its own if we omit one).
 */
export function newRequestId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') {
    return c.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID.
  return 'req-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
