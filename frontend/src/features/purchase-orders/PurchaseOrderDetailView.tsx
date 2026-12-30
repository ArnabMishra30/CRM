'use client';

import { useEffect, useState } from 'react';
import { Send, CheckCircle2, XCircle, PackageCheck } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { DetailShell } from '@/components/layout/DetailShell';
import { DescriptionList } from '@/components/common/DescriptionList';
import { DocumentButton } from '@/components/common/DocumentButton';
import { FormModal } from '@/components/forms/FormModal';
import {
  Card,
  CardHeader,
  CardTitle,
  Button,
  Select,
  Input,
  Badge,
  StatusBadge,
  DataTable,
  LoadingState,
  ErrorState,
  Textarea,
  type Column,
} from '@/components/ui';
import { purchaseOrdersService, type PurchaseOrder, type PurchaseOrderLine } from '@/services/purchaseOrders.service';
import { formatDateTime, humanizeEnum } from '@/lib/format';

const CONDITIONS = [
  { value: 'FRESH', label: 'Fresh' },
  { value: 'FAULTY', label: 'Faulty' },
];

export function PurchaseOrderDetailView({ id }: { id: string }) {
  const { can } = useAuth();
  const po = useApiResource<PurchaseOrder>(() => purchaseOrdersService.get(id), [id]);
  const [cancelling, setCancelling] = useState(false);
  const [receiving, setReceiving] = useState(false);

  if (po.loading) return <LoadingState />;
  if (po.error || !po.data) return <ErrorState onRetry={po.reload} />;

  const order = po.data;
  const status = order.status;
  const lines = order.lines ?? [];

  const lineColumns: Column<PurchaseOrderLine>[] = [
    {
      key: 'sparePart',
      header: 'Part',
      primary: true,
      render: (l) => (
        <div className="flex flex-col">
          <span className="font-medium text-ink">{l.sparePart?.name ?? l.sparePartId}</span>
          {l.sparePart?.partCode && <span className="text-xs text-ink-subtle">{l.sparePart.partCode}</span>}
        </div>
      ),
    },
    { key: 'quantity', header: 'Ordered', align: 'right', render: (l) => l.quantity },
    { key: 'receivedQuantity', header: 'Received', align: 'right', render: (l) => l.receivedQuantity ?? 0 },
    {
      key: 'remainingQuantity',
      header: 'Remaining',
      align: 'right',
      render: (l) => {
        const remaining = l.remainingQuantity ?? l.quantity - (l.receivedQuantity ?? 0);
        return l.fullyReceived ? <Badge tone="success">Complete</Badge> : <span className="font-medium text-ink">{remaining}</span>;
      },
    },
  ];

  return (
    <DetailShell
      backHref="/purchase-orders"
      breadcrumbs={[{ label: 'Purchase orders', href: '/purchase-orders' }, { label: order.poNo }]}
      title={order.poNo}
      subtitle={`${humanizeEnum(order.type)} order${order.location?.name ? ` · ${order.location.name}` : ''}`}
      badges={<StatusBadge value={status} />}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <DocumentButton type="purchase-order" id={order.id} label="PO PDF" filename={`${order.poNo}.pdf`} />
          {can('inventory:write') && status === 'DRAFT' && <SubmitButton id={order.id} onDone={po.reload} />}
          {can('inventory:adjust') && status === 'SUBMITTED' && <ApproveButton id={order.id} onDone={po.reload} />}
          {can('inventory:write') && status === 'APPROVED' && (
            <Button leftIcon={PackageCheck} onClick={() => setReceiving(true)}>
              Receive goods
            </Button>
          )}
          {can('inventory:adjust') && status !== 'RECEIVED' && status !== 'CANCELLED' && (
            <Button variant="ghost" leftIcon={XCircle} onClick={() => setCancelling(true)}>
              Cancel
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <Card>
          <DescriptionList
            items={[
              { label: 'PO number', value: order.poNo },
              { label: 'Status', value: <StatusBadge value={status} /> },
              { label: 'Type', value: humanizeEnum(order.type) },
              { label: 'Location', value: order.location?.name ?? '—' },
              { label: 'PO date', value: formatDateTime(order.poDate) },
              { label: 'Payment term', value: order.paymentTerm ?? '—' },
            ]}
          />
        </Card>

        <Card padding="none" className="overflow-hidden">
          <CardHeader className="p-4">
            <CardTitle>Order lines</CardTitle>
          </CardHeader>
          <div className="p-2 sm:p-3">
            <DataTable<PurchaseOrderLine>
              columns={lineColumns}
              data={lines}
              rowKey={(l) => l.id}
              emptyTitle="No lines"
            />
          </div>
          <p className="border-t border-border px-4 py-3 text-xs text-ink-subtle">
            Goods receipts against an approved order create INWARD stock movements and update the balance for the
            destination location. Receiving can never exceed the remaining ordered quantity.
          </p>
        </Card>
      </div>

      <CancelModal id={order.id} open={cancelling} onClose={() => setCancelling(false)} onDone={po.reload} />
      <ReceiveModal order={order} open={receiving} onClose={() => setReceiving(false)} onDone={po.reload} />
    </DetailShell>
  );
}

function SubmitButton({ id, onDone }: { id: string; onDone: () => void }) {
  const m = useMutation(() => purchaseOrdersService.submit(id), { successMessage: 'Order submitted', onSuccess: onDone });
  return (
    <Button variant="secondary" leftIcon={Send} loading={m.loading} onClick={() => void m.run()}>
      Submit
    </Button>
  );
}

function ApproveButton({ id, onDone }: { id: string; onDone: () => void }) {
  const m = useMutation(() => purchaseOrdersService.approve(id), { successMessage: 'Order approved', onSuccess: onDone });
  return (
    <Button leftIcon={CheckCircle2} loading={m.loading} onClick={() => void m.run()}>
      Approve
    </Button>
  );
}

function CancelModal({ id, open, onClose, onDone }: { id: string; open: boolean; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (open) setReason('');
  }, [open]);
  const m = useMutation(() => purchaseOrdersService.cancel(id, reason || undefined), {
    successMessage: 'Order cancelled',
    onSuccess: () => {
      onClose();
      onDone();
    },
  });
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Cancel purchase order"
      description="The order is cancelled and the reason is recorded in the audit log."
      onSubmit={(e) => {
        e.preventDefault();
        void m.run();
      }}
      submitLabel="Cancel order"
      submitting={m.loading}
      error={m.error}
      destructive
    >
      <Textarea label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
    </FormModal>
  );
}

interface ReceiptDraft {
  quantity: string;
  condition: 'FRESH' | 'FAULTY';
}

function ReceiveModal({
  order,
  open,
  onClose,
  onDone,
}: {
  order: PurchaseOrder;
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const lines = (order.lines ?? []).map((l) => ({
    line: l,
    remaining: l.remainingQuantity ?? l.quantity - (l.receivedQuantity ?? 0),
  }));
  const [drafts, setDrafts] = useState<Record<string, ReceiptDraft>>({});

  useEffect(() => {
    if (!open) return;
    const next: Record<string, ReceiptDraft> = {};
    for (const { line, remaining } of lines) next[line.id] = { quantity: String(Math.max(0, remaining)), condition: 'FRESH' };
    setDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order.id]);

  const receive = useMutation(
    () => {
      const payload = lines
        .map(({ line, remaining }) => {
          const d = drafts[line.id];
          const qty = Math.min(Number(d?.quantity) || 0, remaining);
          return { sparePartId: line.sparePartId, quantity: qty, condition: d?.condition ?? 'FRESH' };
        })
        .filter((l) => l.quantity > 0);
      return purchaseOrdersService.receive(order.id, payload);
    },
    {
      successMessage: 'Goods received',
      onSuccess: () => {
        onClose();
        onDone();
      },
    },
  );

  const setDraft = (lineId: string, patch: Partial<ReceiptDraft>) =>
    setDrafts((prev) => ({ ...prev, [lineId]: { ...prev[lineId], ...patch } }));

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Receive goods"
      description="Enter the quantity received per line. You cannot receive more than the remaining ordered quantity."
      onSubmit={(e) => {
        e.preventDefault();
        void receive.run();
      }}
      submitLabel="Confirm receipt"
      submitting={receive.loading}
      error={receive.error}
      size="lg"
    >
      <div className="flex flex-col gap-3">
        {lines.map(({ line, remaining }) => (
          <div key={line.id} className="rounded-md border border-border p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-medium text-ink">{line.sparePart?.name ?? line.sparePartId}</span>
              <span className="text-xs text-ink-subtle">remaining {remaining}</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Receive quantity"
                type="number"
                min={0}
                max={remaining}
                value={drafts[line.id]?.quantity ?? ''}
                onChange={(e) => setDraft(line.id, { quantity: e.target.value })}
                disabled={remaining <= 0}
              />
              <Select
                label="Condition"
                options={CONDITIONS}
                value={drafts[line.id]?.condition ?? 'FRESH'}
                onChange={(e) => setDraft(line.id, { condition: e.target.value as 'FRESH' | 'FAULTY' })}
                disabled={remaining <= 0}
              />
            </div>
          </div>
        ))}
      </div>
    </FormModal>
  );
}
