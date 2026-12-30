'use client';

import { useMemo, useState } from 'react';
import { UserCog, Shield, MapPin, X } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useListController } from '@/hooks/useListController';
import { useMutation } from '@/hooks/useMutation';
import { ResourceList } from '@/components/data/ResourceList';
import { Card, CardTitle, CardDescription, Input, Select, Button, Badge, StatusBadge, Avatar, type Column } from '@/components/ui';
import { rbacService, type DirectoryUser } from '@/services/rbac.service';
import { formatDate } from '@/lib/format';

const SCOPE_TYPES = [
  { value: 'GLOBAL', label: 'Global' },
  { value: 'BRANCH', label: 'Branch' },
  { value: 'DEALER', label: 'Dealer' },
  { value: 'SELF', label: 'Self' },
  { value: 'PRODUCT_DIVISION', label: 'Product division' },
];

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'LOCKED', label: 'Locked' },
  { value: 'PENDING', label: 'Pending' },
];

function scopeLabel(s: DirectoryUser['scopes'][number]): string {
  const target = s.branchId ?? s.dealerId ?? s.refId;
  return target ? `${s.scopeType} · ${target}` : s.scopeType;
}

export function UserAccessPanel() {
  const roles = useApiResource(() => rbacService.roles(), []);
  const c = useListController<DirectoryUser>((q) => rbacService.users(q), { pageSize: 10, searchable: true });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(() => c.rows.find((u) => u.id === selectedId) ?? null, [c.rows, selectedId]);

  const roleOptions = (roles.data ?? [])
    .filter((r) => r.isAssignable !== false)
    .map((r) => ({ value: r.key, label: `${r.name} (${r.key})` }));
  const roleFilterOptions = (roles.data ?? []).map((r) => ({ value: r.key, label: r.name }));

  const columns: Column<DirectoryUser>[] = [
    {
      key: 'name',
      header: 'User',
      primary: true,
      render: (u) => (
        <div className="flex items-center gap-3">
          <Avatar name={u.fullName} size="sm" />
          <div className="flex flex-col">
            <span className="font-semibold text-ink">{u.fullName}</span>
            <span className="text-xs text-ink-subtle">{u.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'roles',
      header: 'Roles',
      render: (u) =>
        u.roles.length ? (
          <div className="flex flex-wrap gap-1">
            {u.roles.map((r) => (
              <Badge key={r.key} tone="neutral">{r.name}</Badge>
            ))}
          </div>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    { key: 'principalType', header: 'Type', hideOnMobile: true, render: (u) => u.principalType },
    { key: 'status', header: 'Status', render: (u) => <StatusBadge value={u.status} /> },
    { key: 'createdAt', header: 'Added', hideOnMobile: true, render: (u) => formatDate(u.createdAt) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(u) => u.id}
        onRowClick={(u) => setSelectedId(u.id)}
        searchPlaceholder="Search name or email"
        emptyTitle="No users found"
        emptyDescription="Adjust the search or filters."
        filters={
          <>
            <Select
              aria-label="Filter by status"
              options={STATUS_OPTIONS}
              placeholder="All statuses"
              value={c.filters.status ?? ''}
              onChange={(e) => c.setFilter('status', e.target.value)}
              containerClassName="w-full sm:w-40"
            />
            <Select
              aria-label="Filter by role"
              options={roleFilterOptions}
              placeholder="All roles"
              value={c.filters.roleKey ?? ''}
              onChange={(e) => c.setFilter('roleKey', e.target.value)}
              containerClassName="w-full sm:w-44"
            />
          </>
        }
      />

      {!selected ? (
        <Card className="flex items-center gap-3">
          <UserCog className="h-5 w-5 text-primary" aria-hidden />
          <p className="text-sm text-ink-muted">Select a user above to manage their roles and record-level scopes.</p>
        </Card>
      ) : (
        <UserAccessEditor
          key={selected.id}
          user={selected}
          roleOptions={roleOptions}
          onChanged={() => c.reload()}
        />
      )}
    </div>
  );
}

function UserAccessEditor({
  user,
  roleOptions,
  onChanged,
}: {
  user: DirectoryUser;
  roleOptions: { value: string; label: string }[];
  onChanged: () => void;
}) {
  const [roleKey, setRoleKey] = useState('');
  const [scopeType, setScopeType] = useState('BRANCH');
  const [branchId, setBranchId] = useState('');
  const [dealerId, setDealerId] = useState('');
  const [refId, setRefId] = useState('');

  const assignRole = useMutation(() => rbacService.assignRole(user.id, roleKey), {
    successMessage: 'Role assigned',
    onSuccess: () => { setRoleKey(''); onChanged(); },
  });
  const removeRole = useMutation((key: string) => rbacService.removeRole(user.id, key), {
    successMessage: 'Role removed',
    onSuccess: onChanged,
  });
  const grantScope = useMutation(
    () =>
      rbacService.grantScope(user.id, {
        scopeType,
        branchId: branchId || undefined,
        dealerId: dealerId || undefined,
        refId: refId || undefined,
      }),
    {
      successMessage: 'Scope granted',
      onSuccess: () => { setBranchId(''); setDealerId(''); setRefId(''); onChanged(); },
    },
  );
  const revokeScope = useMutation((grantId: string) => rbacService.revokeScope(user.id, grantId), {
    successMessage: 'Scope revoked',
    onSuccess: onChanged,
  });

  const heldKeys = new Set(user.roles.map((r) => r.key));
  const addable = roleOptions.filter((o) => !heldKeys.has(o.value));

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={user.fullName} />
          <div>
            <CardTitle>{user.fullName}</CardTitle>
            <CardDescription>{user.email} · <span className="font-mono text-xs">{user.id}</span></CardDescription>
          </div>
        </div>
        <StatusBadge value={user.status} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Roles */}
        <div className="flex flex-col gap-3 rounded-md border border-border p-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" aria-hidden />
            <p className="text-md font-semibold text-ink">Roles</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {user.roles.length ? (
              user.roles.map((r) => (
                <span key={r.key} className="inline-flex items-center gap-1 rounded-md bg-surface-sunken px-2 py-1 text-sm text-ink">
                  {r.name}
                  <button
                    type="button"
                    aria-label={`Remove ${r.name}`}
                    className="focus-ring rounded-sm text-ink-subtle hover:text-danger"
                    onClick={() => removeRole.run(r.key)}
                    disabled={removeRole.loading}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </span>
              ))
            ) : (
              <span className="text-sm text-ink-subtle">No roles assigned.</span>
            )}
          </div>
          <div className="flex items-end gap-2">
            <Select
              label="Add role"
              options={addable}
              placeholder={addable.length ? 'Select a role' : 'All roles assigned'}
              value={roleKey}
              onChange={(e) => setRoleKey(e.target.value)}
              containerClassName="flex-1"
            />
            <Button variant="primary" loading={assignRole.loading} disabled={!roleKey} onClick={() => assignRole.run()}>
              Assign
            </Button>
          </div>
        </div>

        {/* Scopes */}
        <div className="flex flex-col gap-3 rounded-md border border-border p-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" aria-hidden />
            <p className="text-md font-semibold text-ink">Record-level scopes</p>
          </div>
          <div className="flex flex-col gap-1.5">
            {user.scopes.length ? (
              user.scopes.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 rounded-md bg-surface-sunken px-3 py-1.5 text-sm">
                  <span className="text-ink">{scopeLabel(s)}</span>
                  <Button size="sm" variant="ghost" loading={revokeScope.loading} onClick={() => revokeScope.run(s.id)}>
                    Revoke
                  </Button>
                </div>
              ))
            ) : (
              <span className="text-sm text-ink-subtle">No scopes granted.</span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Select label="Scope type" options={SCOPE_TYPES} value={scopeType} onChange={(e) => setScopeType(e.target.value)} />
            <Input label="Branch ID" value={branchId} onChange={(e) => setBranchId(e.target.value)} disabled={scopeType !== 'BRANCH'} />
            <Input label="Dealer ID" value={dealerId} onChange={(e) => setDealerId(e.target.value)} disabled={scopeType !== 'DEALER'} />
            <Input label="Ref ID" value={refId} onChange={(e) => setRefId(e.target.value)} disabled={scopeType !== 'PRODUCT_DIVISION'} />
          </div>
          <Button variant="primary" loading={grantScope.loading} onClick={() => grantScope.run()}>
            Grant scope
          </Button>
        </div>
      </div>
      <p className="text-xs text-ink-subtle">
        Users can hold multiple roles and multiple scopes; access is the union of all grants. Changes apply on the user&apos;s next request.
      </p>
    </Card>
  );
}
