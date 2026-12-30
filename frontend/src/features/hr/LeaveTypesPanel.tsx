'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { FormModal } from '@/components/forms/FormModal';
import { RequirePermission } from '@/components/auth/RequirePermission';
import {
  Card,
  Button,
  Input,
  Checkbox,
  Badge,
  LoadingState,
  ErrorState,
  EmptyState,
} from '@/components/ui';
import { hrService } from '@/services/hr.service';

export function LeaveTypesPanel() {
  const [creating, setCreating] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const res = useApiResource(() => hrService.leaveTypes(), [reloadKey]);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [isPaid, setIsPaid] = useState(true);

  const create = useMutation(() => hrService.createLeaveType({ code, name, isPaid }), {
    successMessage: 'Leave type created',
    onSuccess: () => {
      setCreating(false);
      setCode('');
      setName('');
      setIsPaid(true);
      setReloadKey((k) => k + 1);
    },
  });

  const rows = res.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-md font-semibold text-ink">Leave types</h2>
        <RequirePermission anyOf={['hr:write']}>
          <Button size="sm" leftIcon={Plus} onClick={() => setCreating(true)}>
            New leave type
          </Button>
        </RequirePermission>
      </div>

      {res.loading && rows.length === 0 ? (
        <LoadingState label="Loading leave types…" />
      ) : res.error ? (
        <ErrorState onRetry={res.reload} />
      ) : rows.length === 0 ? (
        <Card><EmptyState title="No leave types defined" /></Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((lt) => (
            <Card key={lt.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-ink">{lt.name}</p>
                <p className="text-xs text-ink-subtle">{lt.code}</p>
              </div>
              <Badge tone={lt.isPaid ? 'success' : 'neutral'}>{lt.isPaid ? 'Paid' : 'Unpaid'}</Badge>
            </Card>
          ))}
        </div>
      )}

      <FormModal
        open={creating}
        onClose={() => setCreating(false)}
        title="New leave type"
        onSubmit={(e) => {
          e.preventDefault();
          void create.run();
        }}
        submitLabel="Create"
        submitting={create.loading}
        error={create.error}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Code" required value={code} onChange={(e) => setCode(e.target.value)} error={create.error?.fieldErrors?.code} />
          <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} error={create.error?.fieldErrors?.name} />
        </div>
        <Checkbox label="Paid leave" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />
      </FormModal>
    </div>
  );
}
