'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Wallet, PackageCheck, Ban, Download, AlertTriangle } from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { DescriptionList } from '@/components/common/DescriptionList';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, StatusBadge, Badge, Input, Select, LoadingState, ErrorState, Card } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { salesService, type SaleLine, type SalePaymentMethod, type HandoverMethod } from '@/services/sales.service';
import { documentsService } from '@/services/documents.service';
import { formatMoney, formatDateTime } from '@/lib/format';
import { PricedLines } from './PricedLines';

interface Props {
  open: boolean;
  saleId: string | null;
  onClose: () => void;
  onChanged: () => void;
}

const PAY_METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'OTHER', label: 'Other' },
];
const HANDOVER_METHODS = [
  { value: 'NONE', label: 'No confirmation' },
  { value: 'SIGNATURE', label: 'Signature' },
  { value: 'PHOTO', label: 'Photo' },
  { value: 'OTP', label: 'OTP' },
];

export function SaleDetailDrawer({ open, saleId, onClose, onChanged }: Props) {
  const [reloadKey, setReloadKey] = useState(0);
  const [warnings, setWarnings] = useState<string[]>([]);
  const refresh = () => {
    setReloadKey((k) => k + 1);
    onChanged();
  };
  const detail = useApiResource(() => salesService.getSale(saleId as string), [saleId, reloadKey]);

  // payment form
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<SalePaymentMethod>('CASH');
  const [payRef, setPayRef] = useState('');
  // handover form
  const [handoverLine, setHandoverLine] = useState<string | null>(null);
  const [handoverQty, setHandoverQty] = useState('1');
  const [handoverMethod, setHandoverMethod] = useState<HandoverMethod>('NONE');
  const [handoverName, setHandoverName] = useState('');

  useEffect(() => {
    if (open) {
      setWarnings([]);
      setPayAmount('');
      setPayRef('');
      setHandoverLine(null);
    }
  }, [open, saleId]);

  const confirm = useMutation(() => salesService.confirmSale(saleId as string), {
    successMessage: 'Sale confirmed · stock deducted · commission computed',
    onSuccess: (s) => {
      setWarnings(s.commissionWarnings ?? []);
      refresh();
    },
  });
  const invoice = useMutation(() => salesService.invoiceSale(saleId as string), {
    successMessage: 'Tax invoice generated',
    onSuccess: refresh,
  });
  const pay = useMutation(
    () => salesService.recordPayment(saleId as string, { amount: payAmount, method: payMethod, reference: payRef || undefined }),
    {
      successMessage: 'Payment recorded',
      onSuccess: () => {
        setPayAmount('');
        setPayRef('');
        refresh();
      },
    },
  );
  const handover = useMutation(
    () =>
      salesService.handover(saleId as string, {
        saleLineId: handoverLine as string,
        quantity: Number(handoverQty) || 1,
        method: handoverMethod,
        confirmedByName: handoverName || undefined,
      }),
    {
      successMessage: 'Item handover recorded',
      onSuccess: () => {
        setHandoverLine(null);
        setHandoverName('');
        refresh();
      },
    },
  );
  const cancel = useMutation(() => salesService.cancel(saleId as string, { reason: 'Cancelled from sale detail' }), {
    successMessage: 'Sale cancelled · stock restored · commission reversed',
    onSuccess: refresh,
  });
  const downloadInvoice = useMutation(() => documentsService.download('sale-invoice', saleId as string), {
    successMessage: 'Invoice downloaded',
  });

  const s = detail.data;
  const remaining = s ? Math.max(0, Number(s.grandTotal) - Number(s.paidAmount)) : 0;
  const startHandover = (line: SaleLine) => {
    setHandoverLine(line.id);
    setHandoverQty(String(Math.max(1, line.quantity - (line.handedOverQty ?? 0))));
    setHandoverMethod('NONE');
    setHandoverName('');
  };

  return (
    <Drawer open={open} onClose={onClose} title={s?.saleNo ?? 'Sale'} widthClassName="w-[min(34rem,96vw)]">
      {detail.loading && !s ? (
        <LoadingState label="Loading sale…" />
      ) : detail.error || !s ? (
        <ErrorState onRetry={detail.reload} />
      ) : (
        <div className="flex flex-col gap-5 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={s.status} />
            <StatusBadge value={s.paymentStatus} />
            {s.invoiceNo && <Badge tone="info">Invoice {s.invoiceNo}</Badge>}
          </div>

          {warnings.length > 0 && (
            <Card className="flex flex-col gap-1 border border-warning-soft bg-warning-soft/40 text-sm text-warning-ink">
              <span className="flex items-center gap-1 font-medium">
                <AlertTriangle className="h-4 w-4" /> Commission not computed for some lines
              </span>
              <ul className="list-inside list-disc text-xs">
                {warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
              <span className="text-xs">Configure a matching commission rule, then it will apply to future sales.</span>
            </Card>
          )}

          <PricedLines lines={s.lines} totals={s} />

          <DescriptionList
            columns={2}
            items={[
              { label: 'Paid', value: formatMoney(s.paidAmount) },
              { label: 'Balance', value: formatMoney(remaining) },
              { label: 'Confirmed', value: s.confirmedAt ? formatDateTime(s.confirmedAt) : '—' },
              { label: 'Invoiced', value: s.invoicedAt ? formatDateTime(s.invoicedAt) : '—' },
            ]}
          />

          {/* Lifecycle actions */}
          {s.status === 'DRAFT' && (
            <RequirePermission anyOf={['sales:write']}>
              <Button fullWidth size="lg" leftIcon={CheckCircle2} loading={confirm.loading} onClick={() => confirm.run()}>
                Confirm sale
              </Button>
              <p className="-mt-2 text-xs text-ink-subtle">Confirming deducts spare-part stock and computes commission.</p>
            </RequirePermission>
          )}

          {s.status === 'CONFIRMED' && (
            <RequirePermission anyOf={['sales:write']}>
              <Button fullWidth leftIcon={FileText} loading={invoice.loading} onClick={() => invoice.run()}>
                Generate tax invoice
              </Button>
            </RequirePermission>
          )}

          {(s.status === 'INVOICED' || s.status === 'HANDED_OVER') && (
            <Button variant="secondary" fullWidth leftIcon={Download} loading={downloadInvoice.loading} onClick={() => downloadInvoice.run()}>
              Download invoice (PDF)
            </Button>
          )}

          {/* Payment */}
          {(s.status === 'INVOICED' || s.status === 'HANDED_OVER') && s.paymentStatus !== 'COMPLETED' && (
            <RequirePermission anyOf={['sales:write']}>
              <Card className="flex flex-col gap-3">
                <p className="flex items-center gap-2 text-base font-medium text-ink">
                  <Wallet className="h-4 w-4 text-primary" /> Record payment
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input label={`Amount (balance ${formatMoney(remaining)})`} type="number" min={0} step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                  <Select label="Method" options={PAY_METHODS} value={payMethod} onChange={(e) => setPayMethod(e.target.value as SalePaymentMethod)} />
                </div>
                <Input label="Reference (optional)" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="UPI txn id / receipt no." />
                <Button leftIcon={Wallet} disabled={!payAmount} loading={pay.loading} onClick={() => pay.run()}>
                  Record payment
                </Button>
              </Card>
            </RequirePermission>
          )}

          {/* Handover */}
          {(s.status === 'INVOICED' || s.status === 'HANDED_OVER') && (
            <RequirePermission anyOf={['sales:write']}>
              <Card className="flex flex-col gap-3">
                <p className="flex items-center gap-2 text-base font-medium text-ink">
                  <PackageCheck className="h-4 w-4 text-primary" /> Item handover
                </p>
                <ul className="flex flex-col gap-2">
                  {s.lines.map((l) => {
                    const remainingQty = l.quantity - (l.handedOverQty ?? 0);
                    return (
                      <li key={l.id} className="flex items-center justify-between gap-2 rounded-md bg-surface-sunken px-3 py-2">
                        <span className="min-w-0 truncate text-sm text-ink">
                          {l.itemName} <span className="text-xs text-ink-subtle">({l.handedOverQty ?? 0}/{l.quantity})</span>
                        </span>
                        {remainingQty > 0 ? (
                          <Button size="sm" variant="ghost" onClick={() => startHandover(l)}>
                            Hand over
                          </Button>
                        ) : (
                          <Badge tone="success" size="sm">Done</Badge>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {handoverLine && (
                  <div className="flex flex-col gap-2 border-t border-border pt-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input label="Quantity" type="number" min={1} value={handoverQty} onChange={(e) => setHandoverQty(e.target.value)} />
                      <Select label="Confirmation" options={HANDOVER_METHODS} value={handoverMethod} onChange={(e) => setHandoverMethod(e.target.value as HandoverMethod)} />
                    </div>
                    <Input label="Received by (name)" value={handoverName} onChange={(e) => setHandoverName(e.target.value)} placeholder="Customer name" />
                    <div className="flex gap-2">
                      <Button fullWidth leftIcon={PackageCheck} loading={handover.loading} onClick={() => handover.run()}>
                        Confirm handover
                      </Button>
                      <Button fullWidth variant="ghost" onClick={() => setHandoverLine(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </RequirePermission>
          )}

          {/* Payments history */}
          {s.payments.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold text-ink">Payments</p>
              <ul className="flex flex-col gap-1 text-sm">
                {s.payments.map((p) => (
                  <li key={p.id} className="flex justify-between text-ink-muted">
                    <span>{formatDateTime(p.receivedAt)} · {p.method}{p.reference ? ` · ${p.reference}` : ''}</span>
                    <span className="tabular-nums text-ink">{formatMoney(p.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Cancel */}
          {(s.status === 'CONFIRMED' || s.status === 'INVOICED') && (
            <RequirePermission anyOf={['sales:cancel']}>
              <Button variant="ghost" leftIcon={Ban} loading={cancel.loading} onClick={() => cancel.run()}>
                Cancel sale
              </Button>
            </RequirePermission>
          )}

          {s.status === 'CANCELLED' && (
            <Card className="flex items-center gap-2 text-sm text-ink-muted">
              <Ban className="h-4 w-4 text-danger-ink" /> Cancelled{s.cancelReason ? `: ${s.cancelReason}` : ''}. Stock restored and commission reversed.
            </Card>
          )}
        </div>
      )}
    </Drawer>
  );
}
