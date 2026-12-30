'use client';

import { useState } from 'react';
import { FileText, Search, ReceiptText, Pencil, Undo2, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DescriptionList } from '@/components/common/DescriptionList';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { FormModal } from '@/components/forms/FormModal';
import {
  Card,
  CardTitle,
  CardDescription,
  Input,
  Select,
  Checkbox,
  Textarea,
  Button,
  Badge,
  StatusBadge,
  DataTable,
} from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useMutation } from '@/hooks/useMutation';
import { useApiResource } from '@/hooks/useApiResource';
import { useBranchOptions } from '@/features/shared/useBranchOptions';
import { claimsService, type TaxInvoice, type ProformaInvoice } from '@/services/claims.service';
import { DocumentButton } from '@/components/common/DocumentButton';
import { formatMoney, formatDate } from '@/lib/format';
import { MONTH_OPTIONS } from '@/features/claims/constants';

type InvoiceAction = 'revise' | 'credit' | 'payment';

export function FinanceView() {
  const { can } = useAuth();
  const canWrite = can('finance:write');
  const { options: branchOptions, hasGlobalScope } = useBranchOptions();

  // Real document lists (Phase 1 read APIs).
  const proformas = useApiResource(() => claimsService.listProformas({ pageSize: 50 }), []);
  const invoices = useApiResource(() => claimsService.listInvoices({ pageSize: 50 }), []);

  // generate proforma
  const [pfBranch, setPfBranch] = useState(branchOptions.length === 1 ? branchOptions[0].value : '');
  const [pfYear, setPfYear] = useState(String(new Date().getFullYear()));
  const [pfMonth, setPfMonth] = useState(String(new Date().getMonth() + 1));
  const [lastProforma, setLastProforma] = useState<string | null>(null);

  const generate = useMutation(
    () => claimsService.generateProforma({ branchId: pfBranch.trim(), year: Number(pfYear), month: Number(pfMonth) }),
    { successMessage: 'Proforma generated', onSuccess: (r) => { setLastProforma(r.id); proformas.reload(); } },
  );

  // issue invoice
  const [issueProformaId, setIssueProformaId] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('');
  const [interState, setInterState] = useState(false);
  const [invoice, setInvoice] = useState<TaxInvoice | null>(null);

  const issue = useMutation(
    () =>
      claimsService.issueInvoice(issueProformaId.trim(), {
        placeOfSupply: placeOfSupply || undefined,
        interState,
      }),
    { successMessage: 'Tax invoice issued', onSuccess: (inv) => { setInvoice(inv); invoices.reload(); proformas.reload(); } },
  );

  // lookup invoice
  const [lookupId, setLookupId] = useState('');
  const lookup = useMutation(() => claimsService.getInvoice(lookupId.trim()), {
    onSuccess: (inv) => setInvoice(inv),
  });

  const refreshInvoice = async () => {
    if (invoice) {
      const fresh = await claimsService.getInvoice(invoice.id);
      setInvoice(fresh);
    }
  };

  // invoice actions
  const [action, setAction] = useState<InvoiceAction | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Finance" description="Proforma and tax-invoice operations, payments and credit notes." />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <div>
            <CardTitle>Proforma invoices</CardTitle>
            <CardDescription>Branch billing-period proformas in your scope.</CardDescription>
          </div>
          <DataTable<ProformaInvoice>
            data={proformas.data?.rows ?? []}
            rowKey={(r) => r.id}
            loading={proformas.loading}
            error={Boolean(proformas.error)}
            onRetry={proformas.reload}
            emptyTitle="No proformas yet"
            emptyDescription="Generate a proforma below to see it here."
            onRowClick={(r) => setIssueProformaId(r.id)}
            columns={[
              { key: 'no', header: 'Proforma #', primary: true, render: (r) => <span className="font-mono text-sm">{r.proformaNo ?? r.id.slice(0, 8)}</span> },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
              { key: 'period', header: 'Period', hideOnMobile: true, render: (r) => (r.claimPeriodYear ? `${String(r.claimPeriodMonth).padStart(2, '0')}/${r.claimPeriodYear}` : '—') },
              { key: 'total', header: 'Total', align: 'right', render: (r) => formatMoney(r.totalAmount) },
              { key: 'inv', header: 'Invoices', align: 'right', hideOnMobile: true, render: (r) => r.taxInvoices?.length ?? 0 },
              { key: 'doc', header: '', align: 'right', render: (r) => <span onClick={(e) => e.stopPropagation()}><DocumentButton type="proforma-invoice" id={r.id} label="PDF" previewOnly /></span> },
            ]}
          />
        </Card>

        <Card className="flex flex-col gap-3">
          <div>
            <CardTitle>Tax invoices</CardTitle>
            <CardDescription>Issued tax invoices — click to open and act on one.</CardDescription>
          </div>
          <DataTable<TaxInvoice>
            data={invoices.data?.rows ?? []}
            rowKey={(r) => r.id}
            loading={invoices.loading}
            error={Boolean(invoices.error)}
            onRetry={invoices.reload}
            emptyTitle="No tax invoices yet"
            emptyDescription="Issue an invoice from a proforma to see it here."
            onRowClick={(r) => setInvoice(r)}
            columns={[
              { key: 'no', header: 'Invoice #', primary: true, render: (r) => <span className="font-mono text-sm">{r.invoiceNo ?? r.id.slice(0, 8)}</span> },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
              { key: 'date', header: 'Date', hideOnMobile: true, render: (r) => (r.invoiceDate ? formatDate(r.invoiceDate) : '—') },
              { key: 'total', header: 'Total', align: 'right', render: (r) => formatMoney(r.totalAmount) },
            ]}
          />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Generate proforma */}
        <Card className="flex flex-col gap-4">
          <div>
            <CardTitle>Generate proforma</CardTitle>
            <CardDescription>Create a proforma invoice for a branch billing period.</CardDescription>
          </div>
          <RequirePermission
            anyOf={['finance:write']}
            fallback={<p className="text-sm text-ink-subtle">You don&apos;t have permission to generate proformas.</p>}
          >
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (pfBranch.trim()) void generate.run();
              }}
            >
              {branchOptions.length > 0 ? (
                <Select
                  label="Branch"
                  required
                  options={branchOptions}
                  placeholder="Select branch"
                  value={pfBranch}
                  onChange={(e) => setPfBranch(e.target.value)}
                  hint="From your assigned branch scope."
                />
              ) : (
                <Input
                  label="Branch ID"
                  required
                  value={pfBranch}
                  onChange={(e) => setPfBranch(e.target.value)}
                  hint={hasGlobalScope ? 'Global scope: enter the target branch id (no branch directory endpoint).' : 'Enter the branch id.'}
                />
              )}
              <div className="grid grid-cols-2 gap-4">
                <Select label="Month" options={MONTH_OPTIONS} value={pfMonth} onChange={(e) => setPfMonth(e.target.value)} />
                <Input label="Year" type="number" value={pfYear} onChange={(e) => setPfYear(e.target.value)} />
              </div>
              <Button type="submit" leftIcon={FileText} loading={generate.loading} disabled={!pfBranch.trim()}>
                Generate proforma
              </Button>
              {lastProforma && (
                <div className="rounded-md bg-success-soft px-3.5 py-3 text-sm text-success-ink">
                  Proforma created. ID: <span className="font-mono">{lastProforma}</span>
                  <button
                    type="button"
                    className="ml-2 font-medium underline"
                    onClick={() => setIssueProformaId(lastProforma)}
                  >
                    Use for invoice
                  </button>
                </div>
              )}
            </form>
          </RequirePermission>
        </Card>

        {/* Issue invoice */}
        <Card className="flex flex-col gap-4">
          <div>
            <CardTitle>Issue tax invoice</CardTitle>
            <CardDescription>Issue a tax invoice from an existing proforma.</CardDescription>
          </div>
          <RequirePermission
            anyOf={['finance:write']}
            fallback={<p className="text-sm text-ink-subtle">You don&apos;t have permission to issue invoices.</p>}
          >
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (issueProformaId.trim()) void issue.run();
              }}
            >
              <Input
                label="Proforma invoice ID"
                required
                value={issueProformaId}
                onChange={(e) => setIssueProformaId(e.target.value)}
                error={issue.error?.fieldErrors?.proformaInvoiceId}
              />
              <Input label="Place of supply (optional)" value={placeOfSupply} onChange={(e) => setPlaceOfSupply(e.target.value)} />
              <Checkbox label="Inter-state supply" checked={interState} onChange={(e) => setInterState(e.target.checked)} />
              <Button type="submit" leftIcon={ReceiptText} loading={issue.loading} disabled={!issueProformaId.trim()}>
                Issue invoice
              </Button>
              <p className="text-xs text-ink-subtle">
                Tax amounts are computed by the backend from configured GST rules — none are entered here.
              </p>
            </form>
          </RequirePermission>
        </Card>
      </div>

      {/* Lookup */}
      <Card className="flex flex-col gap-4">
        <div>
          <CardTitle>Look up a tax invoice</CardTitle>
          <CardDescription>Fetch a tax invoice by its id to view and act on it.</CardDescription>
        </div>
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (lookupId.trim()) void lookup.run();
          }}
        >
          <Input
            label="Tax invoice ID"
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            containerClassName="flex-1"
            error={lookup.error && !lookup.error.isForbidden ? lookup.error.message : undefined}
          />
          <Button type="submit" leftIcon={Search} loading={lookup.loading} disabled={!lookupId.trim()}>
            Look up
          </Button>
        </form>
      </Card>

      {invoice && (
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CardTitle>{invoice.invoiceNo ?? 'Tax invoice'}</CardTitle>
              <StatusBadge value={invoice.status} />
              {invoice.interState && <Badge tone="info">Inter-state</Badge>}
              <DocumentButton type="tax-invoice" id={invoice.id} label="Invoice PDF" filename={`${invoice.invoiceNo ?? invoice.id}.pdf`} />
            </div>
            {canWrite && (
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" leftIcon={Pencil} onClick={() => setAction('revise')}>
                  Revise
                </Button>
                <Button size="sm" variant="secondary" leftIcon={Undo2} onClick={() => setAction('credit')}>
                  Credit note
                </Button>
                <Button size="sm" variant="secondary" leftIcon={Wallet} onClick={() => setAction('payment')}>
                  Payment
                </Button>
              </div>
            )}
          </div>
          <DescriptionList
            items={[
              { label: 'Invoice number', value: invoice.invoiceNo ?? '—' },
              { label: 'Status', value: <StatusBadge value={invoice.status} /> },
              { label: 'Invoice date', value: invoice.invoiceDate ? formatDate(invoice.invoiceDate) : '—' },
              { label: 'Place of supply', value: invoice.placeOfSupply ?? '—' },
              { label: 'Subtotal', value: formatMoney(invoice.subtotal) },
              { label: 'Tax', value: formatMoney(invoice.taxAmount) },
              { label: 'Total', value: formatMoney(invoice.totalAmount) },
              { label: 'Proforma', value: invoice.proformaInvoiceId ?? '—' },
            ]}
          />
          {invoice.settlement && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-line px-3.5 py-3 text-sm">
              <StatusBadge value={invoice.settlement.status} />
              <span className="text-ink-muted">Paid {formatMoney(invoice.settlement.paidAmount)} · Credited {formatMoney(invoice.settlement.creditedAmount)} · </span>
              <span className="font-medium text-ink">Outstanding {formatMoney(invoice.settlement.outstandingAmount)}</span>
            </div>
          )}
          <p className="text-xs text-ink-subtle">
            Historical invoice snapshots are never edited in place — a revision creates a new versioned record; credit notes and
            payments are recorded against this invoice.
          </p>
        </Card>
      )}

      {invoice && (
        <InvoiceActionModal
          invoice={invoice}
          action={action}
          onClose={() => setAction(null)}
          onDone={async () => {
            setAction(null);
            await refreshInvoice();
            invoices.reload();
          }}
        />
      )}
    </div>
  );
}

function InvoiceActionModal({
  invoice,
  action,
  onClose,
  onDone,
}: {
  invoice: TaxInvoice;
  action: InvoiceAction | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [mode, setMode] = useState('');
  const [reference, setReference] = useState('');

  const run = useMutation(
    async () => {
      if (action === 'revise') return claimsService.reviseInvoice(invoice.id, { reason: reason || undefined });
      if (action === 'credit') return claimsService.addCreditNote(invoice.id, { amount: amount || undefined, reason: reason || undefined });
      if (action === 'payment')
        return claimsService.addPayment(invoice.id, { amount: amount || undefined, mode: mode || undefined, reference: reference || undefined });
    },
    {
      successMessage: 'Invoice updated',
      onSuccess: () => {
        setAmount('');
        setReason('');
        setMode('');
        setReference('');
        onDone();
      },
    },
  );

  const titles: Record<InvoiceAction, string> = {
    revise: 'Revise invoice',
    credit: 'Add credit note',
    payment: 'Record payment',
  };

  return (
    <FormModal
      open={action !== null}
      onClose={onClose}
      title={action ? titles[action] : ''}
      onSubmit={(e) => {
        e.preventDefault();
        void run.run();
      }}
      submitLabel="Save"
      submitting={run.loading}
      error={run.error}
    >
      {(action === 'credit' || action === 'payment') && (
        <Input label="Amount" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      )}
      {action === 'payment' && (
        <>
          <Input label="Mode" value={mode} onChange={(e) => setMode(e.target.value)} placeholder="e.g. BANK, UPI, CASH" />
          <Input label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
        </>
      )}
      {(action === 'revise' || action === 'credit') && (
        <Textarea label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} required={action === 'revise'} />
      )}
    </FormModal>
  );
}
