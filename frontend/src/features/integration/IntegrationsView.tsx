'use client';

import { RefreshCw, Plug, Inbox } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, Badge, Button, StatCard, LoadingState, ErrorState, type BadgeTone } from '@/components/ui';
import { useToast } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { integrationsService, type IntegrationStatusValue } from '@/services/integrations.service';

const STATUS_TONE: Record<IntegrationStatusValue, BadgeTone> = {
  CONNECTED: 'success',
  CONFIGURED_PENDING_VERIFICATION: 'warning',
  NOT_CONFIGURED: 'neutral',
};
const STATUS_LABEL: Record<IntegrationStatusValue, string> = {
  CONNECTED: 'Connected',
  CONFIGURED_PENDING_VERIFICATION: 'Configured — pending verification',
  NOT_CONFIGURED: 'Not configured',
};

export function IntegrationsView() {
  const toast = useToast();
  const { data, loading, error, reload } = useApiResource(() => integrationsService.status(), []);

  const retry = async (id: string) => {
    try {
      await integrationsService.retryOutbox(id);
      toast.success('Event re-queued', 'The failed event will be retried on the next drain.');
      reload();
    } catch {
      toast.error('Retry failed', 'Could not re-queue the event.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="External provider status and delivery health. Credentials are never shown here, and a provider is only marked connected once a live connection is verified."
        actions={<Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={reload}>Refresh</Button>}
      />

      {loading && <LoadingState label="Loading integration status…" />}
      {error && <ErrorState description={error.message} onRetry={reload} />}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Providers" value={data.summary.total} icon={Plug} tone="primary" />
            <StatCard label="Connected" value={data.summary.connected} tone="success" hint="Verified live connections" />
            <StatCard label="Configured (unverified)" value={data.summary.pending} tone="warning" />
            <StatCard label="Not configured" value={data.summary.notConfigured} tone="neutral" />
          </div>

          <section className="grid gap-4 md:grid-cols-2">
            {data.providers.map((p) => (
              <Card key={p.key} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">{p.label}</CardTitle>
                    <CardDescription className="mt-0.5">{p.category} · provider: {p.provider}</CardDescription>
                  </div>
                  <Badge tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                </div>
                <p className="mt-3 text-sm text-ink-muted">{p.note}</p>
                <dl className="mt-3 grid grid-cols-1 gap-2 text-xs text-ink-subtle sm:grid-cols-2">
                  <div>
                    <dt className="font-medium text-ink-muted">Required settings</dt>
                    <dd className="mt-0.5 font-mono">{p.requiredSettings.join(', ') || '—'}</dd>
                  </div>
                  {p.missingSettings.length > 0 && (
                    <div>
                      <dt className="font-medium text-warning-ink">Missing</dt>
                      <dd className="mt-0.5 font-mono">{p.missingSettings.join(', ')}</dd>
                    </div>
                  )}
                </dl>
              </Card>
            ))}
          </section>

          <Card className="p-5">
            <CardHeader className="p-0">
              <CardTitle className="flex items-center gap-2 text-base"><Inbox className="h-4 w-4" /> Outbox delivery health</CardTitle>
              <CardDescription>Events are delivered at-least-once with idempotent handlers; failures retry with backoff and are visible here.</CardDescription>
            </CardHeader>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard label="Pending" value={data.outbox.counts.PENDING} tone="info" />
              <StatCard label="Due now" value={data.outbox.dueNow} tone="warning" />
              <StatCard label="Dispatched" value={data.outbox.counts.DISPATCHED} tone="success" />
              <StatCard label="Failed" value={data.outbox.counts.FAILED} tone="danger" />
            </div>

            {data.outbox.recentFailures.length > 0 && (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs uppercase text-ink-subtle">
                      <th className="py-2 pr-3">Event</th>
                      <th className="py-2 pr-3">Attempts</th>
                      <th className="py-2 pr-3">Last error</th>
                      <th className="py-2 pr-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.outbox.recentFailures.map((f) => (
                      <tr key={f.id} className="border-b border-line/60 align-top">
                        <td className="py-2 pr-3 font-mono text-xs">{f.eventType}</td>
                        <td className="py-2 pr-3 tabular-nums">{f.attempts}/{f.maxAttempts}</td>
                        <td className="py-2 pr-3 text-ink-muted">{f.lastError ?? '—'}</td>
                        <td className="py-2 pr-3 text-right">
                          <Button variant="ghost" size="sm" leftIcon={RefreshCw} onClick={() => retry(f.id)}>Retry</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <CardTitle className="text-base">Handled event types</CardTitle>
            <div className="mt-3 flex flex-wrap gap-2">
              {data.handledEventTypes.map((t) => (
                <Badge key={t} tone="neutral" className="font-mono text-xs">{t}</Badge>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

export default IntegrationsView;
