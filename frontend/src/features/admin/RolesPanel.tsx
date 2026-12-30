'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Save, ShieldCheck } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { FormModal } from '@/components/forms/FormModal';
import {
  Card,
  Button,
  Input,
  Textarea,
  Checkbox,
  Badge,
  LoadingState,
  ErrorState,
  EmptyState,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { rbacService, type Role, type Permission } from '@/services/rbac.service';

function rolePerms(role: Role): string[] {
  return role.permissionKeys ?? role.permissions ?? [];
}

function moduleOf(p: Permission): string {
  return p.module ?? p.key.split(':')[0] ?? 'other';
}

export function RolesPanel() {
  const { can } = useAuth();
  const canManage = can('rbac:manage');
  const [reloadKey, setReloadKey] = useState(0);
  const roles = useApiResource(() => rbacService.roles(), [reloadKey]);
  const permissions = useApiResource(() => rbacService.permissions(), []);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);

  const roleList = useMemo(() => roles.data ?? [], [roles.data]);
  const selectedRole = roleList.find((r) => r.key === selectedKey) ?? null;

  // When selecting a role, seed the checkbox state from its permissions.
  useEffect(() => {
    if (selectedRole) setChecked(new Set(rolePerms(selectedRole)));
  }, [selectedRole]);

  // Default-select the first role once loaded.
  useEffect(() => {
    if (!selectedKey && roleList.length > 0) setSelectedKey(roleList[0].key);
  }, [roleList, selectedKey]);

  const grouped = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const p of permissions.data ?? []) {
      const m = moduleOf(p);
      if (!map.has(m)) map.set(m, []);
      map.get(m)!.push(p);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [permissions.data]);

  const save = useMutation(
    () => rbacService.setRolePermissions(selectedKey as string, Array.from(checked)),
    { successMessage: 'Permissions updated', onSuccess: () => setReloadKey((k) => k + 1) },
  );

  // create role
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isAssignable, setIsAssignable] = useState(true);
  const create = useMutation(
    () => rbacService.createRole({ key, name, description: description || undefined, isAssignable, permissionKeys: [] }),
    {
      successMessage: 'Role created',
      onSuccess: (r) => {
        setCreating(false);
        setKey('');
        setName('');
        setDescription('');
        setIsAssignable(true);
        setReloadKey((k) => k + 1);
        setSelectedKey(r.key);
      },
    },
  );

  if (roles.loading && roleList.length === 0) return <LoadingState label="Loading roles…" />;
  if (roles.error) return <ErrorState onRetry={roles.reload} />;

  const toggle = (permKey: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(permKey)) next.delete(permKey);
      else next.add(permKey);
      return next;
    });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[18rem_1fr]">
      {/* Role list */}
      <Card padding="sm" className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1 py-1">
          <span className="text-sm font-semibold text-ink">Roles</span>
          {canManage && (
            <Button size="sm" variant="ghost" leftIcon={Plus} onClick={() => setCreating(true)}>
              New
            </Button>
          )}
        </div>
        {roleList.length === 0 ? (
          <EmptyState title="No roles" />
        ) : (
          <ul className="flex flex-col gap-1">
            {roleList.map((r) => (
              <li key={r.key}>
                <button
                  type="button"
                  onClick={() => setSelectedKey(r.key)}
                  className={cn(
                    'focus-ring flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors',
                    r.key === selectedKey ? 'bg-surface text-primary shadow-neu-sm' : 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="block truncate text-xs text-ink-subtle">{r.key}</span>
                  </span>
                  {r.isAssignable === false && <Badge tone="neutral" size="sm">system</Badge>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Permission matrix */}
      <Card className="flex flex-col gap-4">
        {!selectedRole ? (
          <EmptyState title="Select a role" description="Choose a role to view and edit its permissions." />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
                <div>
                  <p className="font-semibold text-ink">{selectedRole.name}</p>
                  <p className="text-xs text-ink-subtle">{checked.size} permissions</p>
                </div>
              </div>
              {canManage && (
                <Button size="sm" leftIcon={Save} loading={save.loading} onClick={() => save.run()}>
                  Save permissions
                </Button>
              )}
            </div>

            {permissions.loading ? (
              <LoadingState label="Loading permissions…" />
            ) : permissions.error ? (
              <ErrorState onRetry={permissions.reload} />
            ) : (
              <div className="flex flex-col gap-5">
                {grouped.map(([mod, perms]) => (
                  <div key={mod}>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-subtle">{mod}</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {perms.map((p) => (
                        <Checkbox
                          key={p.key}
                          label={p.action ?? p.key}
                          hint={p.description ?? p.key}
                          checked={checked.has(p.key)}
                          disabled={!canManage}
                          onChange={() => toggle(p.key)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </Card>

      <FormModal
        open={creating}
        onClose={() => setCreating(false)}
        title="Create role"
        onSubmit={(e) => {
          e.preventDefault();
          void create.run();
        }}
        submitLabel="Create"
        submitting={create.loading}
        error={create.error}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Key" required value={key} onChange={(e) => setKey(e.target.value)} placeholder="e.g. branch_manager" error={create.error?.fieldErrors?.key} />
          <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} error={create.error?.fieldErrors?.name} />
        </div>
        <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <Checkbox label="Assignable to users" checked={isAssignable} onChange={(e) => setIsAssignable(e.target.checked)} />
      </FormModal>
    </div>
  );
}
