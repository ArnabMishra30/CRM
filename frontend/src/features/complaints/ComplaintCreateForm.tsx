'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardTitle, CardDescription, Input, Textarea, Select, Checkbox, Button } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { DetailShell } from '@/components/layout/DetailShell';
import { useMutation } from '@/hooks/useMutation';
import { useBranchOptions } from '@/features/shared/useBranchOptions';
import { customerOptions } from '@/features/shared/pickers';
import { complaintsService, type CreateComplaintInput } from '@/services/complaints.service';
import { customersService, type CustomerProduct } from '@/services/customers.service';
import { PRIORITY_OPTIONS } from './constants';
import type { ApiError } from '@/lib/api-error';

function fieldError(error: ApiError | null, name: string): string | undefined {
  return error?.fieldErrors?.[name];
}

export function ComplaintCreateForm() {
  const router = useRouter();
  const { options: branchOptions, loading: branchesLoading, hasGlobalScope } = useBranchOptions();

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerOpt, setCustomerOpt] = useState<EntityOption | null>(null);
  const [branchId, setBranchId] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [defectReported, setDefectReported] = useState('');
  const [source, setSource] = useState('');
  const [channelReference, setChannelReference] = useState('');
  const [isChargeable, setIsChargeable] = useState(false);
  const [customerProductId, setCustomerProductId] = useState('');
  const [products, setProducts] = useState<CustomerProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Default a single branch grant.
  useEffect(() => {
    if (!branchId && branchOptions.length === 1) setBranchId(branchOptions[0].value);
  }, [branchOptions, branchId]);

  // Load the chosen customer's registered products (the only honest product source).
  useEffect(() => {
    setCustomerProductId('');
    setProducts([]);
    if (!customerId) return;
    let active = true;
    setLoadingProducts(true);
    customersService
      .get(customerId)
      .then((c) => {
        if (!active) return;
        setProducts(c.products ?? c.customerProducts ?? []);
      })
      .catch(() => active && setProducts([]))
      .finally(() => active && setLoadingProducts(false));
    return () => {
      active = false;
    };
  }, [customerId]);

  const create = useMutation((input: CreateComplaintInput) => complaintsService.create(input), {
    successMessage: 'Complaint created',
    onSuccess: (complaint) => router.push(`/complaints/${complaint.id}`),
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !branchId.trim()) return;
    const input: CreateComplaintInput = {
      customerId,
      branchId: branchId.trim(),
      priority: priority as CreateComplaintInput['priority'],
      isChargeable,
    };
    if (defectReported.trim()) input.defectReported = defectReported.trim();
    if (source.trim()) input.source = source.trim();
    if (channelReference.trim()) input.channelReference = channelReference.trim();
    if (customerProductId) input.customerProductId = customerProductId;
    void create.run(input);
  };

  const err = create.error;
  const productLabel = (p: CustomerProduct) =>
    p.productModel?.name ?? p.productModel?.modelCode ?? p.productModel?.code ?? p.serialNumber ?? p.id;

  return (
    <DetailShell
      breadcrumbs={[{ label: 'Complaints', href: '/complaints' }, { label: 'New' }]}
      title="New complaint"
      subtitle="Log a service request against a registered customer."
      backHref="/complaints"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        {err && Object.keys(err.fieldErrors).length === 0 && (
          <Card elevation="flat" className="border-danger/40 bg-danger-soft text-sm font-medium text-danger-ink">
            {err.message}
          </Card>
        )}

        <Card className="flex flex-col gap-4">
          <div>
            <CardTitle>Customer &amp; branch</CardTitle>
            <CardDescription>Who reported the issue and where it is handled.</CardDescription>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <EntitySelect
              label="Customer"
              required
              placeholder="Search customers…"
              value={customerId}
              selected={customerOpt}
              onChange={(v, opt) => {
                setCustomerId(v);
                setCustomerOpt(opt);
              }}
              fetchOptions={customerOptions}
              error={fieldError(err, 'customerId')}
              hint="Can't find them? Register the customer first."
            />
            {branchesLoading || branchOptions.length > 0 ? (
              <Select
                label="Branch"
                required
                options={branchOptions}
                placeholder={branchesLoading ? 'Loading branches…' : 'Select branch'}
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                disabled={branchesLoading}
                error={fieldError(err, 'branchId')}
                hint="Service centre that will handle this complaint."
              />
            ) : (
              <Input
                label="Branch ID"
                required
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                error={fieldError(err, 'branchId')}
                hint={
                  hasGlobalScope
                    ? 'Global scope: enter the target branch id (no branch directory endpoint is exposed).'
                    : 'Enter the branch id this complaint belongs to.'
                }
              />
            )}
          </div>
          {customerId && (
            <Select
              label="Product (optional)"
              options={products.map((p) => ({ value: p.id, label: productLabel(p) }))}
              placeholder={loadingProducts ? 'Loading products…' : products.length ? 'Select a registered product' : 'No products registered for this customer'}
              value={customerProductId}
              onChange={(e) => setCustomerProductId(e.target.value)}
              disabled={loadingProducts || products.length === 0}
              hint="Only products already registered to this customer can be selected."
            />
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <div>
            <CardTitle>Complaint details</CardTitle>
            <CardDescription>Classify the request and describe the reported defect.</CardDescription>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Priority"
              options={PRIORITY_OPTIONS}
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              error={fieldError(err, 'priority')}
            />
            <Input
              label="Source (optional)"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. PHONE, EMAIL, WALK_IN"
              error={fieldError(err, 'source')}
            />
            <Input
              label="Channel reference (optional)"
              value={channelReference}
              onChange={(e) => setChannelReference(e.target.value)}
              placeholder="External ticket / call id"
              error={fieldError(err, 'channelReference')}
              containerClassName="sm:col-span-2"
            />
          </div>
          <Textarea
            label="Defect reported (optional)"
            value={defectReported}
            onChange={(e) => setDefectReported(e.target.value)}
            placeholder="Describe the fault as reported by the customer…"
            error={fieldError(err, 'defectReported')}
          />
          <Checkbox
            label="Chargeable service"
            checked={isChargeable}
            onChange={(e) => setIsChargeable(e.target.checked)}
          />
        </Card>

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => router.push('/complaints')}>
            Cancel
          </Button>
          <Button type="submit" loading={create.loading} disabled={!customerId || !branchId.trim()}>
            Create complaint
          </Button>
        </div>
      </form>
    </DetailShell>
  );
}
