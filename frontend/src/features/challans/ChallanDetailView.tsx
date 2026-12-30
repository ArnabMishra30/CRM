'use client';

import { useState } from 'react';
import { Send, PackageCheck, CheckCircle2 } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { DetailShell } from '@/components/layout/DetailShell';
import { DescriptionList } from '@/components/common/DescriptionList';
import { DocumentButton } from '@/components/common/DocumentButton';
import {
  Card,
  CardTitle,
  DataTable,
  StatusBadge,
  Badge,
  Button,
  ConfirmationDialog,
  LoadingState,
  ErrorState,
  type Column,
  type BadgeTone,
} from '@/components/ui';
import { challansService, type Challan, type ChallanLine } from '@/services/challans.service';
import { formatDateTime, formatRelative, humanizeEnum } from '@/lib/format';

const modeTone = (mode: string): BadgeTone => (mode === 'RGP' ? 'info' : mode === 'NRGP' ? 'warning' : 'neutral');

export function ChallanDetailView({ id }: { id: string }) {
  const { can } = useAuth();
  const [reloadKey, setReloadKey] = useState(0);
  const [confirm, setConfirm] = useState<'dispatch' | 'settle' | null>(null);
  const detail = useApiResource(() => challansService.get(id), [id, reloadKey]);
  const onChanged = () => setReloadKey((k) => k + 1);

  const dispatch = useMutation(() => challansService.dispatch(id), { successMessage: 'Gate pass dispatched', onSuccess: onChanged });
  const receive = useMutation(() => challansService.receive(id), { successMessage: 'Stock received back', onSuccess: onChanged });
  const settle = useMutation(() => challansService.settle(id), { successMessage: 'Gate pass settled', onSuccess: onChanged });

  if (detail.loading && !detail.data) return <LoadingState label="Loading gate pass…" />;
  if (detail.error || !detail.data) return <ErrorState onRetry={detail.reload} />;

  const ch: Challan = detail.data;
  const canWrite = can('inventory:write');
  const isRgp = ch.mode === 'RGP';
  const canDispatch = canWrite && ch.status === 'DRAFT';
  const canReceive = canWrite && isRgp && ch.status === 'DISPATCHED';
  const canSettle = canWrite && (ch.status === 'RECEIVED' || (ch.mode === 'NRGP' && ch.status === 'DISPATCHED'));

  const lineColumns: Column<ChallanLine>[] = [
    {
      key: 'part',
      header: 'Part',
      primary: true,
      render: (l) => (
        <div className="flex flex-col">
          <span className="font-medium text-ink">{l.sparePart?.name ?? l.sparePartId}</span>
          {l.sparePart?.partCode && <span className="text-xs text-ink-subtle">{l.sparePart.partCode}</span>}
        </div>
      ),
    },
    { key: 'quantity', header: 'Qty', align: 'right', render: (l) => l.quantity },
    { key: 'condition', header: 'Condition', render: (l) => (l.condition ? <Badge tone={l.condition === 'FAULTY' ? 'warning' : 'neutral'}>{humanizeEnum(l.condition)}</Badge> : '—') },
    { key: 'note', header: 'Note', hideOnMobile: true, render: (l) => l.note ?? '—' },
  ];

  return (
    <DetailShell
      breadcrumbs={[{ label: 'Gate passes', href: '/challans' }, { label: ch.challanNo }]}
      title={ch.challanNo}
      subtitle={`${humanizeEnum(ch.type)} · ${ch.fromLocation?.name ?? '—'} → ${ch.toLocation?.name ?? '—'}`}
      backHref="/challans"
      badges={
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={ch.status} />
          <Badge tone={modeTone(ch.mode)}>{ch.mode}</Badge>
          {isRgp && ch.overdue && <Badge tone="danger" dot>Return overdue</Badge>}
        </div>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <DocumentButton type={ch.mode === 'NONE' ? 'challan' : 'gate-pass'} id={ch.id} label={ch.mode === 'NONE' ? 'Challan' : 'Gate pass'} filename={`${ch.challanNo}.pdf`} />
          {canDispatch && (
            <Button leftIcon={Send} loading={dispatch.loading} onClick={() => setConfirm('dispatch')}>
              Dispatch
            </Button>
          )}
          {canReceive && (
            <Button variant="success" leftIcon={PackageCheck} loading={receive.loading} onClick={() => void receive.run()}>
              Receive return
            </Button>
          )}
          {canSettle && (
            <Button variant="success" leftIcon={CheckCircle2} loading={settle.loading} onClick={() => setConfirm('settle')}>
              Settle
            </Button>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardTitle className="mb-4">Gate pass</CardTitle>
          <DescriptionList
            columns={1}
            items={[
              { label: 'Type', value: humanizeEnum(ch.type) },
              { label: 'Mode', value: <Badge tone={modeTone(ch.mode)}>{ch.mode}</Badge> },
              { label: 'Status', value: <StatusBadge value={ch.status} /> },
              { label: 'From', value: ch.fromLocation?.name ?? '—' },
              { label: 'To', value: ch.toLocation?.name ?? '—' },
              { label: 'Dispatched', value: ch.dispatchedAt ? formatDateTime(ch.dispatchedAt) : '—' },
              { label: 'Received', value: ch.receivedAt ? formatDateTime(ch.receivedAt) : '—' },
              ...(ch.courierName ? [{ label: 'Courier', value: ch.courierName }] : []),
              ...(ch.lrNo ? [{ label: 'LR no.', value: ch.lrNo }] : []),
              ...(ch.transporter ? [{ label: 'Transporter', value: ch.transporter }] : []),
            ]}
          />
        </Card>

        <div className="flex flex-col gap-5 lg:col-span-2">
          {isRgp && (ch.status === 'DISPATCHED' || ch.status === 'RECEIVED') && (
            <Card>
              <CardTitle className="mb-3">Returnable status</CardTitle>
              <DescriptionList
                columns={3}
                items={[
                  { label: 'Outstanding', value: ch.outstanding ?? '—' },
                  {
                    label: 'Expected return',
                    value: ch.expectedReturnBy
                      ? `${formatDateTime(ch.expectedReturnBy)} (${formatRelative(ch.expectedReturnBy)})`
                      : '—',
                  },
                  { label: 'Overdue', value: ch.overdue ? <Badge tone="danger">Yes</Badge> : <Badge tone="success">No</Badge> },
                ]}
              />
            </Card>
          )}
          {ch.mode === 'NRGP' && (
            <Card className="bg-warning-soft/40">
              <p className="text-sm text-ink-muted">
                This is a <span className="font-medium text-ink">non-returnable</span> gate pass — issued stock is not expected back. It
                can be settled directly once dispatched.
              </p>
            </Card>
          )}
          <Card padding="none">
            <div className="border-b border-border p-4">
              <CardTitle>Lines</CardTitle>
            </div>
            <div className="p-2 sm:p-3">
              <DataTable<ChallanLine>
                columns={lineColumns}
                data={ch.lines ?? []}
                rowKey={(l) => l.id}
                emptyTitle="No lines"
              />
            </div>
          </Card>
        </div>
      </div>

      <ConfirmationDialog
        open={confirm === 'dispatch'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await dispatch.run();
        }}
        title="Dispatch gate pass?"
        description="This moves the listed stock out of the source location and records the movement. This cannot be undone directly — a return or adjustment would be required."
        confirmLabel="Dispatch"
      />
      <ConfirmationDialog
        open={confirm === 'settle'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await settle.run();
        }}
        title="Settle gate pass?"
        description="Mark this gate pass as settled. No further stock movement will be recorded against it."
        confirmLabel="Settle"
      />
    </DetailShell>
  );
}
