'use client';

import { Badge } from '@/components/ui';
import { formatMoney } from '@/lib/format';

export interface PricedLine {
  id: string;
  itemKind: 'PRODUCT' | 'SPARE_PART';
  itemName: string;
  itemCode?: string | null;
  quantity: number;
  unitListPrice: string;
  unitDiscount: string;
  unitOfferPrice: string;
  taxRatePct: string;
  taxAmount: string;
  lineSubtotal: string;
  lineTotal: string;
  handedOverQty?: number;
}

export interface Totals {
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  grandTotal: string;
}

/** Customer-facing line table + totals, shared by quotation and sale detail. */
export function PricedLines({ lines, totals }: { lines: PricedLine[]; totals: Totals }) {
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {lines.map((l) => {
          const hasDiscount = Number(l.unitDiscount) > 0;
          return (
            <li key={l.id} className="rounded-lg bg-surface-sunken p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium text-ink">{l.itemName}</span>
                    <Badge tone={l.itemKind === 'PRODUCT' ? 'primary' : 'neutral'} size="sm">
                      {l.itemKind === 'PRODUCT' ? 'Product' : 'Part'}
                    </Badge>
                  </div>
                  {l.itemCode && <span className="font-mono text-xs text-ink-subtle">{l.itemCode}</span>}
                  <div className="mt-1 text-xs text-ink-muted">
                    {formatMoney(l.unitOfferPrice)} × {l.quantity}
                    {hasDiscount && (
                      <span className="ml-1 text-ink-subtle">
                        (was <span className="line-through">{formatMoney(l.unitListPrice)}</span>, −{formatMoney(l.unitDiscount)}/unit)
                      </span>
                    )}
                    {Number(l.taxRatePct) > 0 && <span className="ml-1 text-ink-subtle">· GST {Number(l.taxRatePct)}%</span>}
                  </div>
                  {l.handedOverQty != null && l.handedOverQty > 0 && (
                    <div className="mt-1 text-xs text-success-ink">Handed over: {l.handedOverQty}/{l.quantity}</div>
                  )}
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-ink">{formatMoney(l.lineTotal)}</span>
              </div>
            </li>
          );
        })}
      </ul>

      <dl className="flex flex-col gap-1 border-t border-border pt-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-ink-muted">Subtotal</dt>
          <dd className="tabular-nums text-ink">{formatMoney(totals.subtotal)}</dd>
        </div>
        {Number(totals.discountTotal) > 0 && (
          <div className="flex justify-between">
            <dt className="text-ink-muted">Discount</dt>
            <dd className="tabular-nums text-ink">−{formatMoney(totals.discountTotal)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-ink-muted">Tax</dt>
          <dd className="tabular-nums text-ink">{formatMoney(totals.taxTotal)}</dd>
        </div>
        <div className="flex justify-between border-t border-border pt-1 text-base font-semibold">
          <dt className="text-ink">Total payable</dt>
          <dd className="tabular-nums text-ink">{formatMoney(totals.grandTotal)}</dd>
        </div>
      </dl>
    </div>
  );
}
