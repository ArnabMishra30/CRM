'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, RefreshCw, ExternalLink, Info } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { PageHeader } from '@/components/layout/PageHeader';
import { useBranchOptions } from '@/features/shared/useBranchOptions';
import {
  Card,
  CardTitle,
  Button,
  Select,
  StatusBadge,
  Badge,
  LoadingState,
  ErrorState,
  EmptyState,
} from '@/components/ui';
import { fieldService, type TrackingRow } from '@/services/fieldservice.service';
import { formatDateTime, formatRelative } from '@/lib/format';

const TRACKING_TONE: Record<TrackingRow['trackingStatus'], 'success' | 'warning' | 'neutral'> = {
  LIVE: 'success',
  STALE: 'warning',
  NO_DATA: 'neutral',
};

export function TrackingView() {
  const { options: branchOptions } = useBranchOptions();
  const [branchId, setBranchId] = useState('');
  const [tick, setTick] = useState(0);

  // Auto-refresh every 30s so positions stay reasonably current.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const res = useApiResource(() => fieldService.tracking(branchId || undefined), [branchId, tick]);

  const rows = res.data?.rows ?? [];
  const mapConfigured = res.data ? res.data.mapProvider !== 'NOT_CONFIGURED' : false;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Technician tracking"
        description="Live-ish positions of technicians on active jobs. Positions come from the technician app; the job stays authoritative on the server."
        actions={
          <div className="flex items-center gap-2">
            <Select
              aria-label="Filter by branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              placeholder="All branches"
              options={branchOptions}
              containerClassName="w-48"
            />
            <Button variant="secondary" leftIcon={RefreshCw} loading={res.loading} onClick={() => setTick((n) => n + 1)}>
              Refresh
            </Button>
          </div>
        }
      />

      {/* Honest map placeholder — no paid map provider is wired in. */}
      <Card className="flex flex-col items-center gap-2 py-8 text-center">
        <MapPin className="h-8 w-8 text-ink-subtle" aria-hidden />
        <CardTitle>{mapConfigured ? 'Live map' : 'Live map not configured'}</CardTitle>
        <p className="max-w-md text-sm text-ink-muted">
          {res.data?.mapNote ??
            'No map provider is configured, so positions are shown as coordinates below rather than on an embedded map. Each row links to an external map for that point.'}
        </p>
      </Card>

      {res.loading && !res.data ? (
        <LoadingState label="Loading technician positions…" />
      ) : res.error ? (
        <ErrorState onRetry={res.reload} />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={Info} title="No active jobs" description="Technicians appear here while they have an accepted or in-progress job." />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((r) => {
            const loc = r.lastLocation;
            const osm = loc ? `https://www.openstreetmap.org/?mlat=${loc.latitude}&mlon=${loc.longitude}#map=17/${loc.latitude}/${loc.longitude}` : null;
            return (
              <Card key={r.complaintId} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/complaints/${r.complaintId}`} className="focus-ring rounded-sm font-semibold text-primary hover:underline">
                      {r.complaintNo}
                    </Link>
                    <StatusBadge value={r.jobStatus} size="sm" />
                    <Badge tone={TRACKING_TONE[r.trackingStatus]} dot>
                      {r.trackingStatus === 'LIVE' ? 'Live' : r.trackingStatus === 'STALE' ? 'Stale' : 'No data'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">
                    {r.technician.name ?? r.technician.code ?? r.technician.id.slice(0, 8)}
                    {r.technician.code && r.technician.name ? ` · ${r.technician.code}` : ''}
                  </p>
                  {loc ? (
                    <p className="mt-1 font-mono text-xs text-ink-subtle">
                      {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}
                      {loc.accuracy != null ? ` · ±${Math.round(loc.accuracy)} m` : ''} · {formatRelative(loc.recordedAt)} ({formatDateTime(loc.recordedAt)})
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-ink-subtle">No location reported yet (the technician may have declined location access).</p>
                  )}
                </div>
                {osm && (
                  <a
                    href={osm}
                    target="_blank"
                    rel="noreferrer"
                    className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline"
                  >
                    Open on map <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
