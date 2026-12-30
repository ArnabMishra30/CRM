'use client';

import { useEffect, useState } from 'react';
import { Send, CheckCircle2, XCircle, ShoppingCart, PenLine, Camera } from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { DescriptionList } from '@/components/common/DescriptionList';
import { EvidenceUploader } from '@/components/common/Evidence';
import { Button, StatusBadge, Textarea, Select, LoadingState, ErrorState, Card } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { salesService, type Sale } from '@/services/sales.service';
import { formatDate, formatDateTime } from '@/lib/format';
import { PricedLines } from './PricedLines';

interface Props {
  open: boolean;
  quotationId: string | null;
  onClose: () => void;
  onChanged: () => void;
  onSaleCreated: (sale: Sale) => void;
}

const ACCEPT_METHODS = [
  { value: 'SIGNATURE', label: 'Customer signature' },
  { value: 'PHOTO', label: 'Photo evidence' },
];

/** Quotation lifecycle: present → accept (with captured evidence) → create sale. */
export function QuotationDetailDrawer({ open, quotationId, onClose, onChanged, onSaleCreated }: Props) {
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = () => {
    setReloadKey((k) => k + 1);
    onChanged();
  };
  const detail = useApiResource(() => salesService.getQuotation(quotationId as string), [quotationId, reloadKey]);

  const [acceptMethod, setAcceptMethod] = useState<'SIGNATURE' | 'PHOTO'>('SIGNATURE');
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (open) {
      setRejecting(false);
      setRejectReason('');
      setAcceptMethod('SIGNATURE');
    }
  }, [open, quotationId]);

  const present = useMutation(() => salesService.presentQuotation(quotationId as string), {
    successMessage: 'Quotation presented to customer',
    onSuccess: refresh,
  });
  const accept = useMutation(
    (acceptanceRef: string) => salesService.acceptQuotation(quotationId as string, { acceptanceMethod: acceptMethod, acceptanceRef }),
    { successMessage: 'Customer acceptance recorded', onSuccess: refresh },
  );
  const reject = useMutation(() => salesService.rejectQuotation(quotationId as string, { reason: rejectReason || undefined }), {
    successMessage: 'Quotation rejected',
    onSuccess: () => {
      setRejecting(false);
      refresh();
    },
  });
  const createSale = useMutation(() => salesService.createSale({ quotationId: quotationId as string }), {
    successMessage: 'Sale created from quotation',
    onSuccess: (s) => {
      onChanged();
      onSaleCreated(s);
    },
  });

  const q = detail.data;

  return (
    <Drawer open={open} onClose={onClose} title={q?.quoteNo ?? 'Quotation'} widthClassName="w-[min(34rem,96vw)]">
      {detail.loading && !q ? (
        <LoadingState label="Loading quotation…" />
      ) : detail.error || !q ? (
        <ErrorState onRetry={detail.reload} />
      ) : (
        <div className="flex flex-col gap-5 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={q.status} />
            {q.validUntil && <span className="text-xs text-ink-subtle">Valid until {formatDate(q.validUntil)}</span>}
          </div>

          <PricedLines lines={q.lines} totals={q} />

          {q.notes && (
            <Card className="text-sm text-ink-muted">
              <span className="font-medium text-ink">Notes: </span>
              {q.notes}
            </Card>
          )}

          <DescriptionList
            columns={2}
            items={[
              { label: 'Presented', value: q.presentedAt ? formatDateTime(q.presentedAt) : '—' },
              { label: 'Accepted', value: q.acceptedAt ? formatDateTime(q.acceptedAt) : '—' },
              { label: 'Acceptance', value: q.acceptanceMethod && q.acceptanceMethod !== 'NONE' ? q.acceptanceMethod : '—' },
              { label: 'Status', value: <StatusBadge value={q.status} /> },
            ]}
          />

          {/* Lifecycle actions */}
          {q.status === 'DRAFT' && (
            <Button fullWidth leftIcon={Send} loading={present.loading} onClick={() => present.run()}>
              Present to customer
            </Button>
          )}

          {q.status === 'PRESENTED' && !rejecting && (
            <Card className="flex flex-col gap-3">
              <div>
                <p className="text-base font-medium text-ink">Capture customer acceptance</p>
                <p className="text-xs text-ink-subtle">A sale can only proceed after the customer accepts with real captured evidence.</p>
              </div>
              <Select
                label="Acceptance method"
                options={ACCEPT_METHODS}
                value={acceptMethod}
                onChange={(e) => setAcceptMethod(e.target.value as 'SIGNATURE' | 'PHOTO')}
              />
              <EvidenceUploader
                entityType="QUOTATION"
                entityId={q.id}
                category={acceptMethod}
                label={acceptMethod === 'SIGNATURE' ? 'Capture customer signature' : 'Capture acceptance photo'}
                onUploaded={(a) => accept.run(a.id)}
              />
              {accept.loading && <p className="text-sm text-ink-muted">Recording acceptance…</p>}
              <Button variant="ghost" leftIcon={XCircle} onClick={() => setRejecting(true)}>
                Customer declined
              </Button>
            </Card>
          )}

          {q.status === 'PRESENTED' && rejecting && (
            <Card className="flex flex-col gap-3">
              <Textarea label="Reason (optional)" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={2} />
              <div className="flex gap-2">
                <Button fullWidth variant="danger" leftIcon={XCircle} loading={reject.loading} onClick={() => reject.run()}>
                  Confirm rejection
                </Button>
                <Button fullWidth variant="ghost" onClick={() => setRejecting(false)}>
                  Back
                </Button>
              </div>
            </Card>
          )}

          {q.status === 'ACCEPTED' && (
            <Button fullWidth size="lg" leftIcon={ShoppingCart} loading={createSale.loading} onClick={() => createSale.run()}>
              Create sale from quotation
            </Button>
          )}

          {q.status === 'CONVERTED' && (
            <Card className="flex items-center gap-2 text-sm text-success-ink">
              <CheckCircle2 className="h-4 w-4" /> This quotation has been converted to a sale.
            </Card>
          )}

          {(q.status === 'REJECTED' || q.status === 'EXPIRED') && (
            <Card className="flex items-center gap-2 text-sm text-ink-muted">
              {q.status === 'REJECTED' ? <XCircle className="h-4 w-4 text-danger-ink" /> : <PenLine className="h-4 w-4" />}
              {q.status === 'REJECTED' ? `Rejected${q.rejectedReason ? `: ${q.rejectedReason}` : ''}` : 'This quotation has expired.'}
            </Card>
          )}

          <p className="flex items-center gap-1 text-xs text-ink-subtle">
            <Camera className="h-3.5 w-3.5" /> Evidence is stored securely; acceptance is never assumed without it.
          </p>
        </div>
      )}
    </Drawer>
  );
}
