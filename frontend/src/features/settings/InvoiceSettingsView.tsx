'use client';

import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, Button, Input, Textarea, Switch, LoadingState, ErrorState } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { financeConfigService, type BillingEntity } from '@/services/financeConfig.service';

const EMPTY = {
  name: '',
  legalName: '',
  gstin: '',
  pan: '',
  address: '',
  state: '',
  stateCode: '',
  phone: '',
  email: '',
  invoicePrefix: '',
  declaration: '',
  logoUrl: '',
  isDefault: true,
};

type Form = typeof EMPTY;

function toForm(e: BillingEntity): Form {
  return {
    name: e.name ?? '',
    legalName: e.legalName ?? '',
    gstin: e.gstin ?? '',
    pan: e.pan ?? '',
    address: e.address ?? '',
    state: e.state ?? '',
    stateCode: e.stateCode ?? '',
    phone: e.phone ?? '',
    email: e.email ?? '',
    invoicePrefix: e.invoicePrefix ?? '',
    declaration: e.declaration ?? '',
    logoUrl: e.logoUrl ?? '',
    isDefault: e.isDefault ?? true,
  };
}

/**
 * Settings → Invoice: the seller/company details printed on every customer bill
 * and tax invoice. Editing the default billing entity (or creating the first one)
 * so each downloaded invoice carries the company's GSTIN, address and declaration.
 */
export function InvoiceSettingsView() {
  const { can } = useAuth();
  const canWrite = can('finance:config:write');
  const settings = useApiResource(() => financeConfigService.invoiceSettings(), []);
  const [entityId, setEntityId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>({ ...EMPTY });

  useEffect(() => {
    if (settings.loading) return;
    if (settings.data) {
      setEntityId(settings.data.id);
      setForm(toForm(settings.data));
    } else {
      setEntityId(null);
      setForm({ ...EMPTY });
    }
  }, [settings.loading, settings.data]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation(
    () => {
      const payload: Partial<BillingEntity> = {
        name: form.name.trim(),
        legalName: form.legalName.trim() || null,
        gstin: form.gstin.trim() || null,
        pan: form.pan.trim() || null,
        address: form.address.trim() || null,
        state: form.state.trim() || null,
        stateCode: form.stateCode.trim() || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        invoicePrefix: form.invoicePrefix.trim() || null,
        declaration: form.declaration.trim() || null,
        logoUrl: form.logoUrl.trim() || null,
        isDefault: form.isDefault,
      };
      return entityId
        ? financeConfigService.updateBillingEntity(entityId, payload)
        : financeConfigService.createBillingEntity(payload);
    },
    {
      successMessage: 'Invoice settings saved',
      onSuccess: () => settings.reload(),
    },
  );

  const fieldError = (name: string) => save.error?.fieldErrors?.[name];

  if (settings.loading) return <LoadingState label="Loading invoice settings…" />;
  if (settings.error) return <ErrorState onRetry={settings.reload} />;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Invoice settings"
        description="Company and GST details printed on every customer bill and tax invoice."
      />

      <Card className="p-5">
        <CardHeader className="mb-4 p-0">
          <CardTitle>Seller / company on the invoice</CardTitle>
          <CardDescription>
            These appear as the issuer on bills the technician generates. Leave a field blank to omit it.
          </CardDescription>
        </CardHeader>

        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canWrite) void save.run();
          }}
        >
          {save.error && !save.error.fieldErrors && (
            <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-ink">{save.error.message}</p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Display name" required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Acme Services" error={fieldError('name')} disabled={!canWrite} />
            <Input label="Legal name (optional)" value={form.legalName} onChange={(e) => set('legalName', e.target.value)} placeholder="Registered legal name" error={fieldError('legalName')} disabled={!canWrite} />
            <Input label="GSTIN" value={form.gstin} onChange={(e) => set('gstin', e.target.value)} placeholder="e.g. 29ABCDE1234F1Z5" error={fieldError('gstin')} disabled={!canWrite} />
            <Input label="PAN" value={form.pan} onChange={(e) => set('pan', e.target.value)} placeholder="e.g. ABCDE1234F" error={fieldError('pan')} disabled={!canWrite} />
            <Input label="State" value={form.state} onChange={(e) => set('state', e.target.value)} placeholder="e.g. Karnataka" error={fieldError('state')} disabled={!canWrite} />
            <Input label="State code" value={form.stateCode} onChange={(e) => set('stateCode', e.target.value)} placeholder="e.g. 29" error={fieldError('stateCode')} disabled={!canWrite} />
            <Input label="Phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="Contact number on the invoice" error={fieldError('phone')} disabled={!canWrite} />
            <Input label="Email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="billing@company.com" error={fieldError('email')} disabled={!canWrite} />
            <Input label="Invoice number prefix (optional)" value={form.invoicePrefix} onChange={(e) => set('invoicePrefix', e.target.value)} placeholder="e.g. INV" error={fieldError('invoicePrefix')} disabled={!canWrite} />
            <Input label="Logo URL (optional)" value={form.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} placeholder="https://…" error={fieldError('logoUrl')} disabled={!canWrite} />
          </div>

          <Textarea
            label="Registered address"
            value={form.address}
            onChange={(e) => set('address', e.target.value)}
            rows={2}
            placeholder="Printed under the company name on the invoice."
            disabled={!canWrite}
          />

          <Textarea
            label="Declaration / terms (optional)"
            value={form.declaration}
            onChange={(e) => set('declaration', e.target.value)}
            rows={2}
            placeholder="e.g. Goods once sold will not be taken back. Subject to local jurisdiction."
            disabled={!canWrite}
          />

          <Switch
            label="Use as the default seller on invoices"
            hint="Every new bill uses this company unless another is chosen."
            checked={form.isDefault}
            onCheckedChange={(v) => set('isDefault', v)}
            disabled={!canWrite}
          />

          {canWrite && (
            <div>
              <Button type="submit" leftIcon={Save} loading={save.loading}>
                Save invoice settings
              </Button>
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}

export default InvoiceSettingsView;
