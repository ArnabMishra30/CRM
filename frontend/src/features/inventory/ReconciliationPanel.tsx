'use client';

import { useMemo, useState } from 'react';
import { ClipboardCheck, Plus, Lock } from 'lucide-react';
import {
  Card,
  CardTitle,
  CardDescription,
  Input,
  Textarea,
  Button,
  Badge,
  Select,
  StatusBadge,
  DataTable,
  type Column,
} from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { UnavailableNotice } from '@/components/common/UnavailableNotice';
import { useMutation } from '@/hooks/useMutation';
import { useApiResource } from '@/hooks/useApiResource';
import { useAuth } from '@/hooks/useAuth';
import {
  inventoryService,
  type StockReconciliation,
  type PartRequestRow,
} from '@/services/inventory.service';
import { sparePartOptions } from '@/features/shared/pickers';
import { formatDate } from '@/lib/format';

interface CountedLine {
  partLabel: string;
  quantity: number;
  condition: string;
}

/**
 * Guided stock reconciliation: open a session for a location, add counted lines,
 * then close it. There is no list endpoint for reconciliations, so this tracks
 * only the session you opened in this view (honest — no fabricated history).
 */
export function ReconciliationPanel() {
  const { can } = useAuth();
  const canManage = can('inventory:adjust');

  const [locationId, setLocationId] = useState('');
  const [openNote, setOpenNote] = useState('');
  const [reconId, setReconId] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);

  // count line draft
  const [partId, setPartId] = useState<string | null>(null);
  const [partOpt, setPartOpt] = useState<EntityOption | null>(null);
  const [qty, setQty] = useState('0');
  const [condition, setCondition] = useState('GOOD');
  const [lines, setLines] = useState<CountedLine[]>([]);

  // Real backing data (Phase 1 read APIs).
  const locations = useApiResource(() => inventoryService.locations(), []);
  const recons = useApiResource(() => inventoryService.reconciliations({ pageSize: 50 }), []);
  const partRequests = useApiResource(() => inventoryService.partRequests({ pageSize: 50 }), []);

  const locationOptions = useMemo(
    () => (locations.data ?? []).map((l) => ({ value: l.id, label: `${l.code} — ${l.name}` })),
    [locations.data],
  );

  const open = useMutation(() => inventoryService.openReconciliation({ locationId, note: openNote || undefined }), {
    successMessage: 'Reconciliation opened',
    onSuccess: (r) => {
      setReconId(r.id);
      setClosed(false);
      setLines([]);
      recons.reload();
    },
  });

  const addCount = useMutation(
    () => inventoryService.addCount(reconId as string, { sparePartId: partId, countedQuantity: Number(qty) || 0, condition }),
    {
      successMessage: 'Count recorded',
      onSuccess: () => {
        setLines((prev) => [...prev, { partLabel: partOpt?.label ?? (partId ?? ''), quantity: Number(qty) || 0, condition }]);
        setPartId(null);
        setPartOpt(null);
        setQty('0');
      },
    },
  );

  const closeRecon = useMutation(() => inventoryService.closeReconciliation(reconId as string), {
    successMessage: 'Reconciliation closed',
    onSuccess: () => {
      setClosed(true);
      recons.reload();
    },
  });

  if (!canManage) {
    return (
      <UnavailableNotice
        title="Reconciliation is restricted"
        description="You need the inventory:adjust permission to open or close a stock reconciliation."
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {!reconId && (
        <Card className="flex flex-col gap-4">
          <div>
            <CardTitle>Open a reconciliation</CardTitle>
            <CardDescription>Start a physical stock count for a location.</CardDescription>
          </div>
          {locationOptions.length > 0 ? (
            <Select
              label="Location"
              required
              options={locationOptions}
              placeholder="Select a location to reconcile"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              hint="From your branch scope."
              error={open.error?.fieldErrors?.locationId}
            />
          ) : (
            <Input
              label="Location ID"
              required
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              placeholder="Location to reconcile"
              hint={locations.loading ? 'Loading locations…' : 'No locations in your scope — enter an id.'}
              error={open.error?.fieldErrors?.locationId}
            />
          )}
          <Textarea label="Note" value={openNote} onChange={(e) => setOpenNote(e.target.value)} />
          <div className="flex justify-end">
            <Button leftIcon={ClipboardCheck} loading={open.loading} disabled={!locationId.trim()} onClick={() => open.run()}>
              Open reconciliation
            </Button>
          </div>
        </Card>
      )}

      {reconId && (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-ink-muted">Active session</p>
              <p className="font-mono text-sm text-ink">{reconId}</p>
            </div>
            {closed ? <Badge tone="success" dot>Closed</Badge> : <Badge tone="warning" dot>Open</Badge>}
          </Card>

          {!closed && (
            <Card className="flex flex-col gap-4">
              <CardTitle>Add counted line</CardTitle>
              <EntitySelect
                label="Part"
                required
                placeholder="Search parts…"
                value={partId}
                selected={partOpt}
                onChange={(v, opt) => {
                  setPartId(v);
                  setPartOpt(opt);
                }}
                fetchOptions={sparePartOptions}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input label="Counted quantity" type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
                <Input label="Condition" value={condition} onChange={(e) => setCondition(e.target.value)} />
              </div>
              <div className="flex justify-end">
                <Button variant="secondary" leftIcon={Plus} loading={addCount.loading} disabled={!partId} onClick={() => addCount.run()}>
                  Record count
                </Button>
              </div>
            </Card>
          )}

          {lines.length > 0 && (
            <Card>
              <CardTitle className="mb-3">Counts recorded this session</CardTitle>
              <ul className="divide-y divide-border">
                {lines.map((l, i) => (
                  <li key={i} className="flex items-center justify-between py-2 text-sm">
                    <span className="text-ink">{l.partLabel}</span>
                    <span className="text-ink-muted">
                      {l.quantity} · {l.condition}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {!closed && (
            <div className="flex justify-end">
              <Button variant="danger" leftIcon={Lock} loading={closeRecon.loading} onClick={() => closeRecon.run()}>
                Close reconciliation
              </Button>
            </div>
          )}

          <Button variant="ghost" onClick={() => { setReconId(null); setClosed(false); setLines([]); }}>
            Start another
          </Button>
        </>
      )}

      <Card className="flex flex-col gap-3">
        <div>
          <CardTitle>Reconciliation history</CardTitle>
          <CardDescription>Stock-count sessions for locations in your scope.</CardDescription>
        </div>
        <DataTable<StockReconciliation>
          data={recons.data?.rows ?? []}
          rowKey={(r) => r.id}
          columns={reconColumns}
          loading={recons.loading}
          error={Boolean(recons.error)}
          onRetry={recons.reload}
          emptyTitle="No reconciliations yet"
          emptyDescription="Open a reconciliation above to start a count."
        />
      </Card>

      <Card className="flex flex-col gap-3">
        <div>
          <CardTitle>Part requests</CardTitle>
          <CardDescription>Technician part requests against complaints in your scope.</CardDescription>
        </div>
        <DataTable<PartRequestRow>
          data={partRequests.data?.rows ?? []}
          rowKey={(r) => r.id}
          columns={partRequestColumns}
          loading={partRequests.loading}
          error={Boolean(partRequests.error)}
          onRetry={partRequests.reload}
          emptyTitle="No part requests"
          emptyDescription="Nothing pending in your scope."
        />
      </Card>
    </div>
  );
}

const reconColumns: Column<StockReconciliation>[] = [
  { key: 'reconNo', header: 'Recon #', primary: true, render: (r) => <span className="font-mono text-sm">{r.reconNo}</span> },
  { key: 'location', header: 'Location', render: (r) => (r.location ? `${r.location.code} — ${r.location.name}` : '—') },
  { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  { key: 'lines', header: 'Lines', align: 'right', render: (r) => r._count?.lines ?? 0 },
  { key: 'startedAt', header: 'Started', hideOnMobile: true, render: (r) => formatDate(r.startedAt) },
  { key: 'closedAt', header: 'Closed', hideOnMobile: true, render: (r) => (r.closedAt ? formatDate(r.closedAt) : '—') },
];

const partRequestColumns: Column<PartRequestRow>[] = [
  { key: 'complaint', header: 'Complaint', primary: true, render: (r) => <span className="font-mono text-sm">{r.complaint?.complaintNo ?? '—'}</span> },
  { key: 'part', header: 'Part', render: (r) => (r.sparePart ? `${r.sparePart.partCode} — ${r.sparePart.name}` : r.sparePartId) },
  { key: 'quantity', header: 'Qty', align: 'right', render: (r) => r.quantity },
  { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  { key: 'createdAt', header: 'Requested', hideOnMobile: true, render: (r) => formatDate(r.createdAt) },
];
