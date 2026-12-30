'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { ProductListView } from '@/features/products/ProductListView';

export default function ProductsPage() {
  return (
    <RequirePermission anyOf={['product:read']} fallback={<ForbiddenState />}>
      <ProductListView />
    </RequirePermission>
  );
}
