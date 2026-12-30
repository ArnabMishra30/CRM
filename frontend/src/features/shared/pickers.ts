import type { EntityOption } from '@/components/forms/EntitySelect';
import { customersService } from '@/services/customers.service';
import { techniciansService } from '@/services/technicians.service';
import { inventoryService } from '@/services/inventory.service';
import { partsService } from '@/services/parts.service';
import { amcService } from '@/services/amc.service';
import { productsService } from '@/services/products.service';

/**
 * EntitySelect option sources, each backed by a REAL backend list endpoint.
 * These keep create/edit forms honest: we only ever offer values the API can
 * return. Where the backend exposes no directory (branches, product models,
 * reason codes, users), forms fall back to a documented manual-entry field
 * rather than inventing a picker.
 */

export async function customerOptions(query: string): Promise<EntityOption[]> {
  const { rows } = await customersService.list({ search: query || undefined, pageSize: 20 });
  return rows.map((c) => ({
    value: c.id,
    label: `${c.fullName}`,
    hint: `${c.customerCode}${c.primaryPhone ? ` · ${c.primaryPhone}` : ''}`,
  }));
}

export async function technicianOptions(query: string): Promise<EntityOption[]> {
  const { rows } = await techniciansService.list({ pageSize: 50 });
  const q = query.trim().toLowerCase();
  return rows
    .filter((t) => {
      if (!q) return true;
      return (
        (t.user?.fullName ?? '').toLowerCase().includes(q) ||
        (t.code ?? '').toLowerCase().includes(q)
      );
    })
    .map((t) => ({
      value: t.id,
      label: t.user?.fullName ?? t.code ?? t.id,
      hint: [t.code, t.branch?.name, t.standing].filter(Boolean).join(' · ') || undefined,
    }));
}

export async function sparePartOptions(query: string): Promise<EntityOption[]> {
  const { rows } = await inventoryService.listParts({ search: query || undefined, pageSize: 20, activeOnly: true });
  return rows.map((p) => ({
    value: p.id,
    label: p.name,
    hint: `${p.partCode}${p.uom ? ` · ${p.uom}` : ''}`,
  }));
}

export async function inventoryLocationOptions(query: string): Promise<EntityOption[]> {
  const locations = await inventoryService.locations();
  const q = query.trim().toLowerCase();
  return locations
    .filter((l) => !q || l.name.toLowerCase().includes(q) || (l.code ?? '').toLowerCase().includes(q))
    .map((l) => ({ value: l.id, label: l.name, hint: [l.code, l.type].filter(Boolean).join(' · ') || undefined }));
}

/** ENGINEER (technician van) locations only — for issue-to-technician flows. */
export async function engineerLocationOptions(query: string): Promise<EntityOption[]> {
  const locations = await inventoryService.locations({ type: 'ENGINEER' });
  const q = query.trim().toLowerCase();
  return locations
    .filter((l) => !q || l.name.toLowerCase().includes(q) || (l.code ?? '').toLowerCase().includes(q))
    .map((l) => ({ value: l.id, label: l.name, hint: l.code || undefined }));
}

export async function productModelOptions(query: string): Promise<EntityOption[]> {
  const { rows } = await partsService.listModels({ search: query || undefined, pageSize: 20, activeOnly: true });
  return rows.map((m) => ({ value: m.id, label: m.name, hint: `${m.code}${m.category?.name ? ` · ${m.category.name}` : ''}` }));
}

/** Only SELLABLE, non-discontinued finished products — for quotations/sales. */
export async function sellableProductOptions(query: string): Promise<EntityOption[]> {
  const { rows } = await productsService.list({ search: query || undefined, pageSize: 20, sellableOnly: true });
  return rows.map((p) => ({
    value: p.id,
    label: p.name,
    hint: [p.code, p.listPrice ? `₹${Number(p.listPrice).toLocaleString('en-IN')}` : null].filter(Boolean).join(' · ') || undefined,
  }));
}

export async function amcPlanOptions(query: string): Promise<EntityOption[]> {
  const plans = await amcService.plans();
  const q = query.trim().toLowerCase();
  return plans
    .filter((p) => (p.isActive ?? true) && (!q || p.name.toLowerCase().includes(q) || (p.code ?? '').toLowerCase().includes(q)))
    .map((p) => ({
      value: p.id,
      label: p.name,
      hint: [p.code, p.durationMonths ? `${p.durationMonths} mo` : null].filter(Boolean).join(' · ') || undefined,
    }));
}
