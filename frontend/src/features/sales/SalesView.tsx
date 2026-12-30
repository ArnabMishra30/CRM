'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, Tabs, StatusBadge, Badge, type Column } from '@/components/ui';
import { salesService, type Quotation, type Sale } from '@/services/sales.service';
import { formatMoney, formatDate } from '@/lib/format';
import { QuotationBuilderModal } from './QuotationBuilderModal';
import { QuotationDetailDrawer } from './QuotationDetailDrawer';
import { SaleDetailDrawer } from './SaleDetailDrawer';

const QUOTE_STATUS = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PRESENTED', label: 'Presented' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'CONVERTED', label: 'Converted' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'EXPIRED', label: 'Expired' },
];
const SALE_STATUS = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'INVOICED', label: 'Invoiced' },
  { value: 'HANDED_OVER', label: 'Handed over' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export function SalesView() {
  const [tab, setTab] = useState<'quotations' | 'sales'>('quotations');
  const [builderOpen, setBuilderOpen] = useState(false);
  const [quotationId, setQuotationId] = useState<string | null>(null);
  const [saleId, setSaleId] = useState<string | null>(null);

  const quotes = useListController<Quotation>((q) => salesService.listQuotations(q), {
    sortBy: 'createdAt',
    sortDir: 'desc',
    searchable: false,
  });
  const sales = useListController<Sale>((q) => salesService.listSales(q), {
    sortBy: 'createdAt',
    sortDir: 'desc',
    searchable: false,
  });

  const quoteColumns: Column<Quotation>[] = [
    {
      key: 'quoteNo',
      header: 'Quotation',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.quoteNo}</span>
          <span className="text-xs text-ink-subtle">{r.lines?.length ?? 0} item{(r.lines?.length ?? 0) === 1 ? '' : 's'}</span>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    { key: 'validUntil', header: 'Valid until', hideOnMobile: true, render: (r) => (r.validUntil ? formatDate(r.validUntil) : '—') },
    { key: 'grandTotal', header: 'Total', align: 'right', render: (r) => formatMoney(r.grandTotal) },
  ];

  const saleColumns: Column<Sale>[] = [
    {
      key: 'saleNo',
      header: 'Sale',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.saleNo}</span>
          {r.invoiceNo && <span className="font-mono text-xs text-ink-subtle">{r.invoiceNo}</span>}
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    { key: 'paymentStatus', header: 'Payment', render: (r) => <StatusBadge value={r.paymentStatus} /> },
    { key: 'grandTotal', header: 'Total', align: 'right', hideOnMobile: true, render: (r) => formatMoney(r.grandTotal) },
    {
      key: 'paidAmount',
      header: 'Paid',
      align: 'right',
      render: (r) =>
        Number(r.paidAmount) >= Number(r.grandTotal) && Number(r.grandTotal) > 0 ? (
          <Badge tone="success" size="sm">Paid</Badge>
        ) : (
          formatMoney(r.paidAmount)
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Sales"
        description="Customer quotations and sales of products and spare parts. A sale requires an accepted quotation."
        actions={
          <RequirePermission anyOf={['sales:write']}>
            <Button leftIcon={Plus} onClick={() => setBuilderOpen(true)}>
              New quotation
            </Button>
          </RequirePermission>
        }
      />

      <Tabs
        aria-label="Sales views"
        value={tab}
        onChange={(v) => setTab(v as 'quotations' | 'sales')}
        tabs={[
          { value: 'quotations', label: 'Quotations' },
          { value: 'sales', label: 'Sales' },
        ]}
      />

      {tab === 'quotations' ? (
        <ResourceList
          controller={quotes}
          columns={quoteColumns}
          rowKey={(r) => r.id}
          onRowClick={(r) => setQuotationId(r.id)}
          searchable={false}
          emptyTitle="No quotations"
          emptyDescription="Create a quotation to offer products or spare parts to a customer."
          filters={
            <Select
              aria-label="Filter quotations by status"
              options={QUOTE_STATUS}
              placeholder="All statuses"
              value={quotes.filters.status ?? ''}
              onChange={(e) => quotes.setFilter('status', e.target.value)}
              containerClassName="w-full sm:w-44"
            />
          }
        />
      ) : (
        <ResourceList
          controller={sales}
          columns={saleColumns}
          rowKey={(r) => r.id}
          onRowClick={(r) => setSaleId(r.id)}
          searchable={false}
          emptyTitle="No sales"
          emptyDescription="Sales appear here once a quotation is accepted and converted."
          filters={
            <>
              <Select
                aria-label="Filter sales by status"
                options={SALE_STATUS}
                placeholder="All statuses"
                value={sales.filters.status ?? ''}
                onChange={(e) => sales.setFilter('status', e.target.value)}
                containerClassName="w-full sm:w-40"
              />
              <Select
                aria-label="Filter by payment status"
                options={[
                  { value: 'PENDING', label: 'Payment pending' },
                  { value: 'PARTIAL', label: 'Partially paid' },
                  { value: 'COMPLETED', label: 'Fully paid' },
                ]}
                placeholder="Any payment"
                value={sales.filters.paymentStatus ?? ''}
                onChange={(e) => sales.setFilter('paymentStatus', e.target.value)}
                containerClassName="w-full sm:w-44"
              />
            </>
          }
        />
      )}

      <QuotationBuilderModal open={builderOpen} onClose={() => setBuilderOpen(false)} onCreated={(q) => { quotes.reload(); setQuotationId(q.id); }} />
      <QuotationDetailDrawer
        open={quotationId !== null}
        quotationId={quotationId}
        onClose={() => setQuotationId(null)}
        onChanged={() => quotes.reload()}
        onSaleCreated={(sale) => {
          setQuotationId(null);
          sales.reload();
          setTab('sales');
          setSaleId(sale.id);
        }}
      />
      <SaleDetailDrawer
        open={saleId !== null}
        saleId={saleId}
        onClose={() => setSaleId(null)}
        onChanged={() => sales.reload()}
      />
    </div>
  );
}
