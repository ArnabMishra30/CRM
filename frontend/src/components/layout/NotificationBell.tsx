'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Dot } from 'lucide-react';
import { IconButton, LoadingState, EmptyState, ErrorState } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { notificationsService, type Notification } from '@/services/notifications.service';
import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';

/**
 * In-app notification bell. Polls the unread count on a light interval and
 * loads the list only when the panel is opened. All data is the signed-in
 * user's own (the backend scopes every notification route to req.user).
 */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const refreshCount = useCallback(async () => {
    try {
      setUnread(await notificationsService.unreadCount());
    } catch {
      /* count is best-effort; ignore transient failures */
    }
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const page = await notificationsService.list({ pageSize: 15 });
      setItems(page.rows);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll the unread count (mount + every 60s), pausing when the tab is hidden.
  useEffect(() => {
    refreshCount();
    const tick = () => { if (typeof document === 'undefined' || !document.hidden) refreshCount(); };
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, [refreshCount]);

  // Load the list whenever the panel is opened.
  useEffect(() => {
    if (open) loadList();
  }, [open, loadList]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const markOne = useMutation((id: string) => notificationsService.markRead(id), {
    onSuccess: () => { loadList(); refreshCount(); },
  });
  const markAll = useMutation(() => notificationsService.markAllRead(), {
    successMessage: 'All notifications marked read',
    onSuccess: () => { loadList(); refreshCount(); },
  });

  return (
    <div ref={rootRef} className="relative">
      <span className="relative inline-flex">
        <IconButton
          icon={Bell}
          label="Notifications"
          variant="solid"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
        />
        {unread > 0 && (
          <span
            className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-none text-white"
            aria-hidden
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </span>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-40 flex max-h-[70vh] w-[22rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-lg bg-surface shadow-neu-lg"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <span className="text-sm font-semibold text-ink">Notifications</span>
            <button
              type="button"
              onClick={() => markAll.run()}
              disabled={markAll.loading || items.every((n) => n.readAt)}
              className="focus-ring inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-ink-subtle disabled:no-underline"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden /> Mark all read
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="p-4"><LoadingState label="Loading notifications…" /></div>
            ) : error ? (
              <div className="p-4"><ErrorState description="Couldn't load notifications." onRetry={loadList} /></div>
            ) : items.length === 0 ? (
              <div className="p-6"><EmptyState title="All caught up" description="You have no notifications." icon={Bell} /></div>
            ) : (
              <ul className="divide-y divide-border">
                {items.map((n) => {
                  const unreadItem = !n.readAt;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => { if (unreadItem) markOne.run(n.id); }}
                        className={cn(
                          'focus-ring flex w-full items-start gap-2 px-4 py-3 text-left transition-colors hover:bg-surface-sunken',
                          unreadItem && 'bg-primary/5',
                        )}
                      >
                        <span className="mt-0.5 shrink-0">
                          {unreadItem ? (
                            <Dot className="h-5 w-5 text-primary" aria-label="Unread" />
                          ) : (
                            <span className="block h-5 w-5" aria-hidden />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">{n.title}</span>
                          {n.body && <span className="mt-0.5 block text-xs text-ink-muted line-clamp-2">{n.body}</span>}
                          <span className="mt-1 block text-[11px] text-ink-subtle">{formatRelative(n.createdAt)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
