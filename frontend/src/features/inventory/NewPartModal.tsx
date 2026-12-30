'use client';

import { useEffect, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { inventoryService, type SparePart } from '@/services/inventory.service';

/** Create a spare-part master record. */
export function NewPartModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (part: SparePart) => void;
}) {
  const [partCode, setPartCode] = useState('');
  const [name, setName] = useState('');
  const [uom, setUom] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [partCategory, setPartCategory] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [sapCode, setSapCode] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [exFactoryPrice, setExFactoryPrice] = useState('');

  useEffect(() => {
    if (!open) return;
    setPartCode('');
    setName('');
    setUom('');
    setHsnCode('');
    setPartCategory('');
    setGroupCode('');
    setSapCode('');
    setSalePrice('');
    setExFactoryPrice('');
  }, [open]);

  const create = useMutation(
    () => {
      const body: Record<string, unknown> = { partCode, name };
      if (uom) body.uom = uom;
      if (hsnCode) body.hsnCode = hsnCode;
      if (partCategory) body.partCategory = partCategory;
      if (groupCode) body.groupCode = groupCode;
      if (sapCode) body.sapCode = sapCode;
      if (salePrice) body.salePrice = salePrice;
      if (exFactoryPrice) body.exFactoryPrice = exFactoryPrice;
      return inventoryService.createPart(body);
    },
    {
      successMessage: 'Part created',
      onSuccess: (p) => {
        onSaved(p);
        onClose();
      },
    },
  );

  const fe = (name: string) => create.error?.fieldErrors?.[name];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="New spare part"
      description="Add a part to the parts master."
      onSubmit={(e) => {
        e.preventDefault();
        void create.run();
      }}
      submitLabel="Create part"
      submitting={create.loading}
      error={create.error}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Part code" required value={partCode} onChange={(e) => setPartCode(e.target.value)} error={fe('partCode')} />
        <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} error={fe('name')} />
        <Input label="UOM" value={uom} onChange={(e) => setUom(e.target.value)} placeholder="e.g. NOS, SET" error={fe('uom')} />
        <Input label="Part category" value={partCategory} onChange={(e) => setPartCategory(e.target.value)} error={fe('partCategory')} />
        <Input label="HSN code" value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} error={fe('hsnCode')} />
        <Input label="Group code" value={groupCode} onChange={(e) => setGroupCode(e.target.value)} error={fe('groupCode')} />
        <Input label="SAP code" value={sapCode} onChange={(e) => setSapCode(e.target.value)} error={fe('sapCode')} />
        <Input label="Sale price" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} placeholder="Decimal, e.g. 1250.00" error={fe('salePrice')} />
        <Input label="Ex-factory price" value={exFactoryPrice} onChange={(e) => setExFactoryPrice(e.target.value)} placeholder="Decimal" error={fe('exFactoryPrice')} />
      </div>
    </FormModal>
  );
}
