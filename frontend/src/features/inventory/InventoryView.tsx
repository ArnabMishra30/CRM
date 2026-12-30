'use client';

import { useState } from 'react';
import { ChevronDown, ArrowDownToLine, ArrowLeftRight, SlidersHorizontal, Truck, Undo2, PackageX, Recycle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs, Dropdown, type TabItem, type DropdownItem } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { PartsPanel } from './PartsPanel';
import { BalancesPanel } from './BalancesPanel';
import { MovementsPanel } from './MovementsPanel';
import { ReconciliationPanel } from './ReconciliationPanel';
import { StockActionModal, type StockActionKind } from './StockActionModal';

const TABS: TabItem[] = [
  { value: 'parts', label: 'Parts' },
  { value: 'balances', label: 'Stock balances' },
  { value: 'movements', label: 'Movements' },
  { value: 'reconciliation', label: 'Reconciliation' },
];

export function InventoryView() {
  const { can } = useAuth();
  const [tab, setTab] = useState('parts');
  const [action, setAction] = useState<StockActionKind | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const actionItems: DropdownItem[] = [];
  if (can('inventory:write')) actionItems.push({ label: 'Record inward', icon: ArrowDownToLine, onSelect: () => setAction('inward') });
  if (can('inventory:issue')) actionItems.push({ label: 'Transfer stock', icon: ArrowLeftRight, onSelect: () => setAction('transfer') });
  if (can('inventory:issue')) actionItems.push({ label: 'Issue to technician', icon: Truck, onSelect: () => setAction('issue') });
  if (can('inventory:issue')) actionItems.push({ label: 'Return from technician', icon: Undo2, onSelect: () => setAction('return') });
  if (can('inventory:write')) actionItems.push({ label: 'Receive defective', icon: PackageX, onSelect: () => setAction('defective') });
  if (can('inventory:adjust')) actionItems.push({ label: 'Change condition', icon: Recycle, onSelect: () => setAction('change-condition') });
  if (can('inventory:adjust')) actionItems.push({ label: 'Adjust stock', icon: SlidersHorizontal, onSelect: () => setAction('adjust') });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Inventory"
        description="Spare parts, stock balances and movements across your locations."
        actions={
          actionItems.length > 0 ? (
            <Dropdown
              label="Stock actions"
              align="end"
              items={actionItems}
              trigger={
                <span className="focus-ring inline-flex h-11 items-center gap-2 rounded-md bg-primary px-4 text-base font-medium text-white shadow-neu-sm hover:bg-primary-hover">
                  Stock actions
                  <ChevronDown className="h-4 w-4" aria-hidden />
                </span>
              }
            />
          ) : undefined
        }
      />

      <Tabs tabs={TABS} value={tab} onChange={setTab} aria-label="Inventory sections" className="border-b border-border pb-2" />

      {tab === 'parts' && <PartsPanel />}
      {tab === 'balances' && <BalancesPanel key={`balances-${refreshToken}`} />}
      {tab === 'movements' && <MovementsPanel key={`movements-${refreshToken}`} />}
      {tab === 'reconciliation' && <ReconciliationPanel />}

      <StockActionModal
        kind={action}
        open={action !== null}
        onClose={() => setAction(null)}
        onDone={() => setRefreshToken((t) => t + 1)}
      />
    </div>
  );
}
