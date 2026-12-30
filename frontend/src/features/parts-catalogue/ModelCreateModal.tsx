'use client';

import { useEffect, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Checkbox } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { partsService, type ProductModel } from '@/services/parts.service';

/** Create a product-model master record. */
export function ModelCreateModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (model: ProductModel) => void;
}) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [materialCode, setMaterialCode] = useState('');
  const [freeInstall, setFreeInstall] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setName('');
    setMaterialCode('');
    setFreeInstall(false);
  }, [open]);

  const create = useMutation(
    () => {
      const body: Record<string, unknown> = { code, name, freeInstall };
      if (materialCode) body.materialCode = materialCode;
      return partsService.createModel(body);
    },
    {
      successMessage: 'Model created',
      onSuccess: (m) => {
        onSaved(m);
        onClose();
      },
    },
  );

  const fe = (field: string) => create.error?.fieldErrors?.[field];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="New product model"
      description="Add a model to the product-model master."
      onSubmit={(e) => {
        e.preventDefault();
        void create.run();
      }}
      submitLabel="Create model"
      submitting={create.loading}
      error={create.error}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Model code" required value={code} onChange={(e) => setCode(e.target.value)} error={fe('code')} />
        <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} error={fe('name')} />
        <Input label="Material code" value={materialCode} onChange={(e) => setMaterialCode(e.target.value)} error={fe('materialCode')} />
      </div>
      <Checkbox label="Free installation" checked={freeInstall} onChange={(e) => setFreeInstall(e.target.checked)} />
    </FormModal>
  );
}
