'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { UnavailableNotice } from '@/components/common/UnavailableNotice';
import { ResourceList } from '@/components/data/ResourceList';
import { Tabs, Select, Input, Badge, StatusBadge, ForbiddenState, type TabItem, type Column } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useListController } from '@/hooks/useListController';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { auditService, type AuditLog } from '@/services/audit.service';
import { formatDateTime } from '@/lib/format';
import { RolesPanel } from './RolesPanel';
import { UserAccessPanel } from './UserAccessPanel';

const TABS: TabItem[] = [
  { value: 'roles', label: 'Roles & permissions' },
  { value: 'access', label: 'User access' },
  { value: 'audit', label: 'Audit log' },
  { value: 'integrations', label: 'Integrations' },
  { value: 'config', label: 'Configuration' },
];

const MODULE_OPTIONS = [
  'rbac', 'customer', 'complaint', 'inventory', 'amc', 'claim', 'finance', 'technician', 'report', 'hr', 'audit', 'attachment',
].map((m) => ({ value: m, label: m }));

export function AdminView() {
  const [tab, setTab] = useState('roles');
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Administration" description="Access control, integrations and system configuration." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} aria-label="Administration sections" className="border-b border-border pb-2" />

      {tab === 'roles' && <RolesPanel />}
      {tab === 'access' && <UserAccessPanel />}
      {tab === 'audit' && <AuditLogPanel />}

      {tab === 'integrations' && (
        <div className="flex flex-col gap-3">
          <UnavailableNotice
            title="Integration status pending real providers"
            description="SAP, SMS and email integrations are not connected to live providers. No fabricated 'success' status is shown."
            detail="Needs a GET /integrations/status and outbox/retry endpoints before this can display real delivery state."
          />
        </div>
      )}

      {tab === 'config' && (
        <div className="flex flex-col gap-3">
          <UnavailableNotice
            title="Business, SLA & tax configuration reads are not exposed"
            description="Business settings, SLA policies and GST/tax rules are enforced server-side but have no GET/PUT endpoints for the UI yet. Financial configuration (billing entities, GST rates, SSI payout matrix) is managed on the dedicated Finance configuration page."
            detail="Needs GET/PUT endpoints for SLA policies and business settings. SSI payout + GST config is already available under Finance configuration."
          />
        </div>
      )}
    </div>
  );
}

function AuditLogPanel() {
  const { can } = useAuth();
  const c = useListController<AuditLog>((q) => auditService.list(q), { pageSize: 20, searchable: false, sortBy: undefined });

  // Debounced free-text action filter.
  const [actionInput, setActionInput] = useState('');
  const debouncedAction = useDebouncedValue(actionInput, 350);
  useEffect(() => {
    c.setFilter('action', debouncedAction.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedAction]);

  if (!can('audit:read')) {
    return <ForbiddenState description="You need the audit:read permission to view the audit log." />;
  }

  const columns: Column<AuditLog>[] = [
    {
      key: 'createdAt',
      header: 'When',
      primary: true,
      render: (l) => <span className="whitespace-nowrap text-sm">{formatDateTime(l.createdAt)}</span>,
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (l) => (
        <div className="flex flex-col">
          <span className="text-ink">{l.actorRole ?? '—'}</span>
          {l.actorUserId && <span className="font-mono text-xs text-ink-subtle">{l.actorUserId.slice(0, 10)}</span>}
        </div>
      ),
    },
    { key: 'action', header: 'Action', render: (l) => <span className="font-medium text-ink">{l.action}</span> },
    { key: 'module', header: 'Module', hideOnMobile: true, render: (l) => <Badge tone="neutral">{l.module}</Badge> },
    {
      key: 'entity',
      header: 'Entity',
      hideOnMobile: true,
      render: (l) => (
        <div className="flex flex-col">
          <span className="text-ink">{l.entityType}</span>
          {l.entityId && <span className="font-mono text-xs text-ink-subtle">{l.entityId.slice(0, 10)}</span>}
        </div>
      ),
    },
    { key: 'outcome', header: 'Outcome', render: (l) => <StatusBadge value={l.outcome ?? 'ALLOWED'} /> },
  ];

  return (
    <ResourceList
      controller={c}
      columns={columns}
      rowKey={(l) => l.id}
      searchable={false}
      emptyTitle="No audit events"
      emptyDescription="No audit records match these filters."
      filters={
        <>
          <Select
            aria-label="Filter by module"
            options={MODULE_OPTIONS}
            placeholder="All modules"
            value={c.filters.module ?? ''}
            onChange={(e) => c.setFilter('module', e.target.value)}
            containerClassName="w-full sm:w-40"
          />
          <Input
            aria-label="Filter by action"
            placeholder="Action contains…"
            value={actionInput}
            onChange={(e) => setActionInput(e.target.value)}
            containerClassName="w-full sm:w-48"
          />
          <Input
            type="date"
            aria-label="From date"
            value={c.filters.from ?? ''}
            onChange={(e) => c.setFilter('from', e.target.value)}
            containerClassName="w-full sm:w-40"
          />
          <Input
            type="date"
            aria-label="To date"
            value={c.filters.to ?? ''}
            onChange={(e) => c.setFilter('to', e.target.value)}
            containerClassName="w-full sm:w-40"
          />
        </>
      }
    />
  );
}
