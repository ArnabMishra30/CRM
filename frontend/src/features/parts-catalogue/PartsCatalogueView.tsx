'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs, type TabItem } from '@/components/ui';
import { PartsMasterPanel } from './PartsMasterPanel';
import { ModelsPanel } from './ModelsPanel';
import { CataloguePanel } from './CataloguePanel';

const TABS: TabItem[] = [
  { value: 'parts', label: 'Parts' },
  { value: 'models', label: 'Models' },
  { value: 'catalogue', label: 'Catalogue' },
];

/**
 * Parts master data: the spare-part master (with alternates + discontinued
 * handling), the product-model master (with BOM + e-catalogue), and a unified
 * catalogue search. All reads/writes go through the real /parts endpoints.
 */
export function PartsCatalogueView() {
  const [tab, setTab] = useState('parts');

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Parts catalogue"
        description="Spare-part master, product models, bill of materials, alternates and e-catalogue."
      />
      <Tabs tabs={TABS} value={tab} onChange={setTab} aria-label="Parts catalogue sections" className="border-b border-border pb-2" />

      {tab === 'parts' && <PartsMasterPanel />}
      {tab === 'models' && <ModelsPanel />}
      {tab === 'catalogue' && <CataloguePanel />}
    </div>
  );
}
