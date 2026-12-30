import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';

/**
 * Read-only reference/config lists (backend `/config/*`). These back UI pickers
 * and filters: branch directory, service categories, complaint types, product
 * models, SLA policies. Branches are scope-filtered server-side.
 */

export interface BranchRef {
  id: string;
  code: string;
  name: string;
  city?: string | null;
  state?: string | null;
  organizationId?: string | null;
}

export interface ServiceCategoryRef {
  id: string;
  code: string;
  name: string;
}

export interface ComplaintTypeRef {
  id: string;
  code: string;
  name: string;
  defaultPriority?: string | null;
  serviceCategoryId?: string | null;
  isChargeableDefault?: boolean | null;
}

export interface ProductModelRef {
  id: string;
  code: string;
  name: string;
  categoryId?: string | null;
  brandId?: string | null;
}

export interface SlaPolicyRef {
  id: string;
  name: string;
  priority?: string | null;
  responseMinutes?: number | null;
  resolutionHours?: number | null;
}

export const configService = {
  async branches(): Promise<BranchRef[]> {
    return pluckArray<BranchRef>(await api.get('/config/branches'), 'branches');
  },
  async serviceCategories(): Promise<ServiceCategoryRef[]> {
    return pluckArray<ServiceCategoryRef>(await api.get('/config/service-categories'), 'serviceCategories');
  },
  async complaintTypes(): Promise<ComplaintTypeRef[]> {
    return pluckArray<ComplaintTypeRef>(await api.get('/config/complaint-types'), 'complaintTypes');
  },
  async productModels(q?: string): Promise<ProductModelRef[]> {
    return pluckArray<ProductModelRef>(await api.get('/config/product-models', q ? { query: { q } } : undefined), 'productModels');
  },
  async slaPolicies(): Promise<SlaPolicyRef[]> {
    return pluckArray<SlaPolicyRef>(await api.get('/config/sla-policies'), 'slaPolicies');
  },
};

export default configService;
