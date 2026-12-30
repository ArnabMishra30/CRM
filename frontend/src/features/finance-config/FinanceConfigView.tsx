'use client';

import { useMemo, useState } from 'react';
import { Plus, Pencil, CheckCircle2, Archive, Trash2, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { FormModal } from '@/components/forms/FormModal';
import {
  Card,
  CardTitle,
  CardDescription,
  Tabs,
  Button,
  Input,
  Select,
  Textarea,
  Badge,
  StatusBadge,
  DataTable,
  type Column,
  ConfirmationDialog,
} from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/ui/Toast';
import {
  financeConfigService,
  type BillingEntity,
  type GstTaxConfig,
  type PayoutMatrix,
  type PayoutMatrixRule,
} from '@/services/financeConfig.service';
import { configService, type ComplaintTypeRef } from '@/services/config.service';
import { formatMoney, formatDate } from '@/lib/format';

const TABS = [
  { value: 'billing', label: 'Billing entities' },
  { value: 'gst', label: 'GST / tax' },
  { value: 'matrix', label: 'SSI payout matrix' },
];

export function FinanceConfigView() {
  const [tab, setTab] = useState('matrix');
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Financial configuration"
        description="Billing entities, GST/tax rates and the versioned SSI payout matrix. Issued claims and invoices snapshot their amounts, so editing configuration never rewrites history."
      />
      <Tabs tabs={TABS} value={tab} onChange={setTab} aria-label="Financial configuration sections" />
      {tab === 'billing' && <BillingEntitiesPanel />}
      {tab === 'gst' && <GstConfigPanel />}
      {tab === 'matrix' && <PayoutMatrixPanel />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Billing entities                                                            */
/* -------------------------------------------------------------------------- */

function BillingEntitiesPanel() {
  const { can } = useAuth();
  const canWrite = can('finance:config:write');
  const res = useApiResource(() => financeConfigService.billingEntities(), []);
  const [editing, setEditing] = useState<BillingEntity | null>(null);
  const [creating, setCreating] = useState(false);

  const columns: Column<BillingEntity>[] = [
    { key: 'name', header: 'Name', primary: true, render: (r) => r.name },
    { key: 'gstin', header: 'GSTIN', hideOnMobile: true, render: (r) => r.gstin ?? '—' },
    { key: 'pan', header: 'PAN', hideOnMobile: true, render: (r) => r.pan ?? '—' },
    { key: 'active', header: 'Active', render: (r) => (r.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">Inactive</Badge>) },
    ...(canWrite
      ? [{ key: 'actions', header: '', align: 'right' as const, render: (r: BillingEntity) => (
          <Button size="sm" variant="ghost" leftIcon={Pencil} onClick={() => setEditing(r)}>Edit</Button>
        ) }]
      : []),
  ];

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle>Billing entities</CardTitle>
          <CardDescription>Legal entities that issue tax invoices.</CardDescription>
        </div>
        {canWrite && <Button leftIcon={Plus} onClick={() => setCreating(true)}>New entity</Button>}
      </div>
      <DataTable<BillingEntity>
        data={res.data ?? []}
        rowKey={(r) => r.id}
        columns={columns}
        loading={res.loading}
        error={Boolean(res.error)}
        onRetry={res.reload}
        emptyTitle="No billing entities"
        emptyDescription={canWrite ? 'Create one to issue tax invoices.' : 'None configured.'}
      />
      {(creating || editing) && (
        <BillingEntityModal
          entity={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onDone={() => { setCreating(false); setEditing(null); res.reload(); }}
        />
      )}
    </Card>
  );
}

function BillingEntityModal({ entity, onClose, onDone }: { entity: BillingEntity | null; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(entity?.name ?? '');
  const [gstin, setGstin] = useState(entity?.gstin ?? '');
  const [pan, setPan] = useState(entity?.pan ?? '');
  const [address, setAddress] = useState(entity?.address ?? '');
  const [isActive, setIsActive] = useState(entity?.isActive ?? true);

  const save = useMutation(
    () => {
      const body = { name: name.trim(), gstin: gstin.trim() || undefined, pan: pan.trim() || undefined, address: address.trim() || undefined, isActive };
      return entity ? financeConfigService.updateBillingEntity(entity.id, body) : financeConfigService.createBillingEntity(body);
    },
    { successMessage: entity ? 'Billing entity updated' : 'Billing entity created', onSuccess: onDone },
  );

  return (
    <FormModal
      open
      onClose={onClose}
      title={entity ? 'Edit billing entity' : 'New billing entity'}
      submitLabel="Save"
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save.run(); }}
    >
      <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} error={save.error?.fieldErrors?.name} />
      <Input label="GSTIN" value={gstin} onChange={(e) => setGstin(e.target.value)} error={save.error?.fieldErrors?.gstin} />
      <Input label="PAN" value={pan} onChange={(e) => setPan(e.target.value)} error={save.error?.fieldErrors?.pan} />
      <Textarea label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
      <Select label="Status" value={isActive ? 'active' : 'inactive'} onChange={(e) => setIsActive(e.target.value === 'active')} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
    </FormModal>
  );
}

/* -------------------------------------------------------------------------- */
/* GST / tax configs                                                           */
/* -------------------------------------------------------------------------- */

function GstConfigPanel() {
  const { can } = useAuth();
  const canWrite = can('finance:config:write');
  const res = useApiResource(() => financeConfigService.gstConfigs(), []);
  const [creating, setCreating] = useState(false);

  const columns: Column<GstTaxConfig>[] = [
    { key: 'name', header: 'Name', primary: true, render: (r) => r.name },
    { key: 'hsn', header: 'HSN', render: (r) => r.hsnCode ?? '—' },
    { key: 'cgst', header: 'CGST %', align: 'right', render: (r) => String(r.cgstRate) },
    { key: 'sgst', header: 'SGST %', align: 'right', render: (r) => String(r.sgstRate) },
    { key: 'igst', header: 'IGST %', align: 'right', render: (r) => String(r.igstRate) },
    { key: 'from', header: 'Effective', hideOnMobile: true, render: (r) => formatDate(r.effectiveFrom) },
    { key: 'active', header: 'Active', render: (r) => (r.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">Inactive</Badge>) },
  ];

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle>GST / tax configuration</CardTitle>
          <CardDescription>Effective-dated tax rates by HSN. Invoices snapshot the rate applied at issue time.</CardDescription>
        </div>
        {canWrite && <Button leftIcon={Plus} onClick={() => setCreating(true)}>New rate</Button>}
      </div>
      <DataTable<GstTaxConfig>
        data={res.data ?? []}
        rowKey={(r) => r.id}
        columns={columns}
        loading={res.loading}
        error={Boolean(res.error)}
        onRetry={res.reload}
        emptyTitle="No tax configuration"
        emptyDescription={canWrite ? 'Add a GST rate to compute invoice tax.' : 'None configured.'}
      />
      {creating && <GstConfigModal onClose={() => setCreating(false)} onDone={() => { setCreating(false); res.reload(); }} />}
    </Card>
  );
}

function GstConfigModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [cgstRate, setCgst] = useState('9');
  const [sgstRate, setSgst] = useState('9');
  const [igstRate, setIgst] = useState('18');
  const [effectiveFrom, setFrom] = useState(new Date().toISOString().slice(0, 10));

  const save = useMutation(
    () => financeConfigService.createGstConfig({
      name: name.trim(),
      hsnCode: hsnCode.trim() || undefined,
      cgstRate: Number(cgstRate),
      sgstRate: Number(sgstRate),
      igstRate: Number(igstRate),
      effectiveFrom,
    }),
    { successMessage: 'GST configuration created', onSuccess: onDone },
  );

  return (
    <FormModal
      open
      onClose={onClose}
      title="New GST / tax rate"
      submitLabel="Create"
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save.run(); }}
    >
      <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} error={save.error?.fieldErrors?.name} />
      <Input label="HSN code" value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} hint="Leave blank for a default rate." />
      <div className="grid grid-cols-3 gap-3">
        <Input label="CGST %" type="number" value={cgstRate} onChange={(e) => setCgst(e.target.value)} />
        <Input label="SGST %" type="number" value={sgstRate} onChange={(e) => setSgst(e.target.value)} />
        <Input label="IGST %" type="number" value={igstRate} onChange={(e) => setIgst(e.target.value)} />
      </div>
      <Input label="Effective from" type="date" value={effectiveFrom} onChange={(e) => setFrom(e.target.value)} />
    </FormModal>
  );
}

/* -------------------------------------------------------------------------- */
/* SSI payout matrix                                                           */
/* -------------------------------------------------------------------------- */

function PayoutMatrixPanel() {
  const { can } = useAuth();
  const canWrite = can('finance:config:write');
  const canActivate = can('finance:config:activate');
  const toast = useToast();

  const matrices = useApiResource(() => financeConfigService.matrices(), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = useApiResource(
    () => (selectedId ? financeConfigService.getMatrix(selectedId) : Promise.resolve(null)),
    [selectedId],
  );

  const complaintTypes = useApiResource(() => configService.complaintTypes(), []);
  const [creating, setCreating] = useState(false);
  const [addingRule, setAddingRule] = useState(false);
  const [confirm, setConfirm] = useState<null | 'activate' | 'archive'>(null);
  const [ruleToDelete, setRuleToDelete] = useState<PayoutMatrixRule | null>(null);

  const selected = detail.data;
  const isDraft = selected?.status === 'DRAFT';

  const activate = useMutation(() => financeConfigService.activateMatrix(selectedId as string), {
    successMessage: 'Matrix activated',
    onSuccess: () => { setConfirm(null); matrices.reload(); detail.reload(); },
    onError: (err) => {
      // Ambiguity / rule conflicts are returned as a 422 with details — surface them.
      toast.error('Activation refused', err.message);
      setConfirm(null);
      return true;
    },
  });
  const archive = useMutation(() => financeConfigService.archiveMatrix(selectedId as string), {
    successMessage: 'Matrix archived',
    onSuccess: () => { setConfirm(null); matrices.reload(); detail.reload(); },
  });
  const validate = useMutation(() => financeConfigService.validateMatrix(selectedId as string), {
    onSuccess: (r) => {
      if (r.conflicts.length === 0) toast.success('No conflicts', 'This matrix is safe to activate.');
      else toast.error('Ambiguous rules', `${r.conflicts.length} conflicting pair(s) must be resolved before activation.`);
    },
  });
  const deleteRule = useMutation(() => financeConfigService.deleteRule(ruleToDelete!.id), {
    successMessage: 'Rule removed',
    onSuccess: () => { setRuleToDelete(null); detail.reload(); },
  });

  const matrixColumns: Column<PayoutMatrix>[] = [
    { key: 'name', header: 'Name', primary: true, render: (r) => r.name },
    { key: 'version', header: 'Version', align: 'right', render: (r) => `v${r.version}` },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    { key: 'from', header: 'Effective', hideOnMobile: true, render: (r) => formatDate(r.effectiveFrom) },
  ];

  const ruleColumns: Column<PayoutMatrixRule>[] = [
    { key: 'warranty', header: 'Warranty', primary: true, render: (r) => <Badge tone={r.warrantyStatus === 'IN' ? 'success' : r.warrantyStatus === 'OUT' ? 'warning' : 'neutral'}>{r.warrantyStatus}</Badge> },
    { key: 'ctype', header: 'Complaint type', render: (r) => complaintTypes.data?.find((c) => c.id === r.complaintTypeId)?.name ?? (r.complaintTypeId ? r.complaintTypeId : 'Any') },
    { key: 'amount', header: 'Payout', align: 'right', render: (r) => formatMoney(r.payoutAmount) },
    { key: 'note', header: 'Note', hideOnMobile: true, render: (r) => r.note ?? '—' },
    ...(canWrite && isDraft
      ? [{ key: 'actions', header: '', align: 'right' as const, render: (r: PayoutMatrixRule) => (
          <Button size="sm" variant="ghost" leftIcon={Trash2} onClick={() => setRuleToDelete(r)}>Remove</Button>
        ) }]
      : []),
  ];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
      {/* matrices list */}
      <Card className="flex flex-col gap-3 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Payout matrices</CardTitle>
            <CardDescription>One ACTIVE matrix at a time. Draft, add rules, validate, then activate.</CardDescription>
          </div>
          {canWrite && <Button size="sm" leftIcon={Plus} onClick={() => setCreating(true)}>New draft</Button>}
        </div>
        <DataTable<PayoutMatrix>
          data={matrices.data ?? []}
          rowKey={(r) => r.id}
          columns={matrixColumns}
          loading={matrices.loading}
          error={Boolean(matrices.error)}
          onRetry={matrices.reload}
          onRowClick={(r) => setSelectedId(r.id)}
          emptyTitle="No matrices"
          emptyDescription={canWrite ? 'Create a draft to define SSI payout rules.' : 'None configured.'}
        />
      </Card>

      {/* selected matrix detail */}
      <Card className="flex flex-col gap-3 lg:col-span-3">
        {!selectedId ? (
          <div className="py-10 text-center text-sm text-ink-muted">Select a matrix to view its rules.</div>
        ) : detail.loading ? (
          <div className="py-10 text-center text-sm text-ink-muted">Loading…</div>
        ) : selected ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CardTitle>{selected.name} · v{selected.version}</CardTitle>
                <StatusBadge value={selected.status} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isDraft && (
                  <Button size="sm" variant="secondary" leftIcon={ShieldAlert} loading={validate.loading} onClick={() => void validate.run()}>
                    Validate
                  </Button>
                )}
                {isDraft && canWrite && (
                  <Button size="sm" variant="secondary" leftIcon={Plus} onClick={() => setAddingRule(true)}>Add rule</Button>
                )}
                {isDraft && canActivate && (
                  <Button size="sm" leftIcon={CheckCircle2} onClick={() => setConfirm('activate')}>Activate</Button>
                )}
                {selected.status === 'ACTIVE' && canActivate && (
                  <Button size="sm" variant="danger" leftIcon={Archive} onClick={() => setConfirm('archive')}>Archive</Button>
                )}
              </div>
            </div>
            <p className="text-xs text-ink-subtle">
              Rules are editable only while DRAFT. Activation runs an ambiguity check and refuses if two rules could tie.
              Other dimensions (product category, company code, location) default to wildcards for the demo; complaint type and
              warranty status are the primary dimensions here.
            </p>
            <DataTable<PayoutMatrixRule>
              data={selected.rules ?? []}
              rowKey={(r) => r.id}
              columns={ruleColumns}
              emptyTitle="No rules yet"
              emptyDescription={isDraft ? 'Add at least one rule before activating.' : 'This matrix has no rules.'}
            />
          </>
        ) : (
          <div className="py-10 text-center text-sm text-ink-muted">Could not load this matrix.</div>
        )}
      </Card>

      {creating && (
        <MatrixCreateModal onClose={() => setCreating(false)} onDone={(m) => { setCreating(false); matrices.reload(); setSelectedId(m.id); }} />
      )}
      {addingRule && selectedId && (
        <RuleModal
          matrixId={selectedId}
          complaintTypes={complaintTypes.data ?? []}
          onClose={() => setAddingRule(false)}
          onDone={() => { setAddingRule(false); detail.reload(); }}
        />
      )}
      <ConfirmationDialog
        open={confirm === 'activate'}
        onClose={() => setConfirm(null)}
        onConfirm={() => { void activate.run(); }}
        title="Activate this matrix?"
        description="The current ACTIVE matrix (if any) will be archived. Existing claims keep their snapshotted amounts."
        confirmLabel="Activate"
      />
      <ConfirmationDialog
        open={confirm === 'archive'}
        onClose={() => setConfirm(null)}
        onConfirm={() => { void archive.run(); }}
        title="Archive this matrix?"
        description="No active matrix will remain until another is activated; new claims cannot resolve a payout until then."
        confirmLabel="Archive"
      />
      <ConfirmationDialog
        open={Boolean(ruleToDelete)}
        onClose={() => setRuleToDelete(null)}
        onConfirm={() => { void deleteRule.run(); }}
        title="Remove this rule?"
        confirmLabel="Remove"
      />
    </div>
  );
}

function MatrixCreateModal({ onClose, onDone }: { onClose: () => void; onDone: (m: PayoutMatrix) => void }) {
  const [name, setName] = useState('');
  const [effectiveFrom, setFrom] = useState(new Date().toISOString().slice(0, 10));
  const save = useMutation(
    () => financeConfigService.createMatrix({ name: name.trim(), effectiveFrom }),
    { successMessage: 'Draft matrix created', onSuccess: onDone },
  );
  return (
    <FormModal
      open
      onClose={onClose}
      title="New payout matrix (draft)"
      submitLabel="Create draft"
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save.run(); }}
    >
      <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} hint="A new version is created automatically if the name exists." error={save.error?.fieldErrors?.name} />
      <Input label="Effective from" type="date" value={effectiveFrom} onChange={(e) => setFrom(e.target.value)} />
    </FormModal>
  );
}

function RuleModal({
  matrixId,
  complaintTypes,
  onClose,
  onDone,
}: {
  matrixId: string;
  complaintTypes: ComplaintTypeRef[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [warrantyStatus, setWarranty] = useState('IN');
  const [complaintTypeId, setComplaintTypeId] = useState('');
  const [payoutAmount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const save = useMutation(
    () => financeConfigService.addRule(matrixId, {
      warrantyStatus,
      complaintTypeId: complaintTypeId || undefined,
      payoutAmount: Number(payoutAmount),
      note: note.trim() || undefined,
    }),
    { successMessage: 'Rule added', onSuccess: onDone },
  );

  const ctOptions = useMemo(
    () => [{ value: '', label: 'Any complaint type (wildcard)' }, ...complaintTypes.map((c) => ({ value: c.id, label: c.name }))],
    [complaintTypes],
  );

  return (
    <FormModal
      open
      onClose={onClose}
      title="Add payout rule"
      submitLabel="Add rule"
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => { e.preventDefault(); if (payoutAmount) void save.run(); }}
    >
      <Select label="Warranty status" value={warrantyStatus} onChange={(e) => setWarranty(e.target.value)} options={[{ value: 'IN', label: 'In warranty' }, { value: 'OUT', label: 'Out of warranty' }, { value: 'UNKNOWN', label: 'Unknown' }]} />
      <Select label="Complaint type" value={complaintTypeId} onChange={(e) => setComplaintTypeId(e.target.value)} options={ctOptions} />
      <Input label="Payout amount (INR)" type="number" required value={payoutAmount} onChange={(e) => setAmount(e.target.value)} error={save.error?.fieldErrors?.payoutAmount} />
      <Textarea label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
    </FormModal>
  );
}
