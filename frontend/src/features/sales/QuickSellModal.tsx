'use client';

import { useState } from 'react';
import { Search, Plus, Minus, Trash2, Package, Wrench, ShoppingCart } from 'lucide-react';
import { Dialog, Button, Input, Badge, Switch, LoadingState, ErrorState, EmptyState } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useToast } from '@/components/ui/Toast';
import { catalogService, type CatalogItem } from '@/services/catalog.service';
import { salesService, type LineInput } from '@/services/sales.service';

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

interface CartLine {
  item: CatalogItem;
  qty: number;
  /** A part given free under warranty — recorded (stock deducts) but not charged. */
  noCharge?: boolean;
}

interface Props {
  open: boolean;
  onClose: () => void;
  customerId: string | null;
  customerLabel?: string | null;
  complaintId?: string | null;
  /** The job's existing draft bill (cart). When set, items are appended to it. */
  saleId?: string | null;
  /** Called after items are added, so the caller can refresh the job. */
  onAdded?: () => void;
}

/**
 * The simple technician picker: browse the price list (products + parts), tap to
 * add, then "Add to bill". Items go onto the job's running bill (the cart) — no
 * PDF is produced here; the technician generates the final bill from the job
 * screen once the work is done. Prices and the ongoing discount are set by admin
 * on the master — the technician never edits a price.
 */
export function QuickSellModal({ open, onClose, customerId, customerLabel, complaintId, saleId, onAdded }: Props) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);

  const catalog = useApiResource(() => (open ? catalogService.list({ search: search.trim() || undefined }) : Promise.resolve({ items: [] })), [open, search]);
  const items = catalog.data?.items ?? [];

  const addToCart = (item: CatalogItem) => {
    setCart((c) => {
      const i = c.findIndex((l) => l.item.id === item.id && l.item.kind === item.kind);
      if (i >= 0) {
        const next = [...c];
        next[i] = { ...next[i], qty: next[i].qty + 1 };
        return next;
      }
      return [...c, { item, qty: 1 }];
    });
  };
  const changeQty = (idx: number, delta: number) => {
    setCart((c) => c.flatMap((l, i) => (i === idx ? (l.qty + delta <= 0 ? [] : [{ ...l, qty: l.qty + delta }]) : [l])));
  };
  const removeLine = (idx: number) => {
    setCart((c) => c.filter((_, i) => i !== idx));
  };
  // Toggle a part between charged and free-under-warranty (parts only).
  const toggleCharge = (idx: number) => {
    setCart((c) => c.map((l, i) => (i === idx ? { ...l, noCharge: !l.noCharge } : l)));
  };

  const itemsTotal = cart.reduce((s, l) => s + (l.noCharge ? 0 : l.item.sellingPrice * l.qty), 0);
  const savings = cart.reduce((s, l) => s + (l.noCharge ? 0 : l.item.unitDiscount * l.qty), 0);

  // Add the picked items to the job's bill (cart). If the job has no bill yet,
  // the first add creates it; otherwise items are appended. No PDF is produced.
  const add = useMutation(
    async () => {
      const lines: LineInput[] = cart.map((l) => ({
        itemKind: l.item.kind,
        productModelId: l.item.kind === 'PRODUCT' ? l.item.id : undefined,
        sparePartId: l.item.kind === 'SPARE_PART' ? l.item.id : undefined,
        quantity: l.qty,
        noCharge: l.noCharge || undefined,
      }));
      if (saleId) {
        await salesService.addLines(saleId, lines);
      } else {
        await salesService.createSale({ customerId: customerId ?? undefined, complaintId: complaintId ?? undefined, lines });
      }
    },
    {
      onSuccess: () => {
        toast.success('Added to bill', 'The items are on this job’s bill.');
        onAdded?.();
        close();
      },
    },
  );

  const close = () => {
    if (add.loading) return;
    setCart([]);
    setSearch('');
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Add to bill"
      description={customerLabel ? `Items used/sold for ${customerLabel}` : 'Pick the products or parts used on this job.'}
      size="lg"
      closeOnBackdrop={!add.loading}
      hideClose={add.loading}
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="text-sm">
            <span className="text-ink-subtle">Adding</span>{' '}
            <span className="text-lg font-semibold text-ink">{inr(itemsTotal)}</span>
            {savings > 0 && <span className="ml-2 text-xs font-medium text-success-ink">saved {inr(savings)}</span>}
            <span className="block text-xs text-ink-subtle">+ tax, on the bill</span>
          </div>
          <Button
            size="lg"
            leftIcon={ShoppingCart}
            disabled={cart.length === 0 || (!customerId && !saleId)}
            loading={add.loading}
            onClick={() => add.run()}
          >
            {add.loading ? 'Adding…' : 'Add to bill'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {!customerId && !saleId && (
          <div className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning-ink">
            This job has no linked customer, so a bill can&apos;t be started.
          </div>
        )}

        {/* What you're adding now */}
        {cart.length > 0 && (
          <div className="rounded-lg bg-surface-sunken p-3">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
              <ShoppingCart className="h-4 w-4" aria-hidden /> Adding to the bill
            </p>
            <ul className="flex flex-col gap-2">
              {cart.map((l, idx) => (
                <li key={`${l.item.kind}-${l.item.id}`} className="flex flex-col gap-1.5 rounded-md bg-surface px-2.5 py-2 shadow-neu-sm">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{l.item.name}</p>
                      <p className="text-xs text-ink-subtle">{l.noCharge ? 'Warranty · no charge' : `${inr(l.item.sellingPrice)} each`}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="ghost" size="sm" aria-label="Decrease" onClick={() => changeQty(idx, -1)}>
                        <Minus className="h-4 w-4" aria-hidden />
                      </Button>
                      <span className="w-6 text-center text-sm font-semibold tabular-nums">{l.qty}</span>
                      <Button variant="ghost" size="sm" aria-label="Increase" onClick={() => changeQty(idx, 1)}>
                        <Plus className="h-4 w-4" aria-hidden />
                      </Button>
                    </div>
                    <span className="w-20 text-right text-sm font-semibold tabular-nums">
                      {l.noCharge ? <Badge tone="info" size="sm">Warranty</Badge> : <span className="text-ink">{inr(l.item.sellingPrice * l.qty)}</span>}
                    </span>
                    <Button variant="ghost" size="sm" aria-label="Remove" onClick={() => removeLine(idx)}>
                      <Trash2 className="h-4 w-4 text-danger" aria-hidden />
                    </Button>
                  </div>
                  {l.item.kind === 'SPARE_PART' && (
                    <Switch
                      checked={!l.noCharge}
                      onCheckedChange={() => toggleCharge(idx)}
                      label={l.noCharge ? 'Free under warranty' : 'Charge the customer'}
                    />
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Search */}
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products or parts…"
          leftIcon={Search}
          aria-label="Search the catalogue"
        />

        {/* Catalogue grid */}
        {catalog.loading && !catalog.data ? (
          <LoadingState label="Loading price list…" />
        ) : catalog.error ? (
          <ErrorState onRetry={catalog.reload} />
        ) : items.length === 0 ? (
          <EmptyState icon={Package} title="Nothing to show" description="No sellable products or parts match. Set prices under Products / Parts." />
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {items.map((it) => {
              const hasDiscount = it.unitDiscount > 0;
              return (
                <button
                  key={`${it.kind}-${it.id}`}
                  type="button"
                  onClick={() => addToCart(it)}
                  className="focus-ring flex items-center gap-3 rounded-lg bg-surface p-3 text-left shadow-neu-sm transition hover:shadow-neu active:shadow-neu-pressed"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-sunken">
                    {it.kind === 'PRODUCT' ? <Package className="h-5 w-5 text-primary" aria-hidden /> : <Wrench className="h-5 w-5 text-primary" aria-hidden />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{it.name}</p>
                    <p className="text-xs text-ink-subtle">
                      {it.code}
                      {it.kind === 'SPARE_PART' && ' · part'}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{inr(it.sellingPrice)}</span>
                      {hasDiscount && <span className="text-xs text-ink-subtle line-through">{inr(it.originalPrice)}</span>}
                      {hasDiscount && (
                        <Badge tone="success" size="sm">
                          {it.discountType === 'PERCENT' ? `${it.discountValue}% off` : `${inr(it.unitDiscount)} off`}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Plus className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Dialog>
  );
}

export default QuickSellModal;
