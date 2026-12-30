import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import type { Paginated } from '@/types/api';

export type CustomerStatus = 'ACTIVE' | 'PROVISIONAL' | 'MERGED' | 'INACTIVE';

export interface Customer {
  id: string;
  customerCode: string;
  fullName: string;
  primaryPhone: string;
  altPhone?: string | null;
  email?: string | null;
  status: CustomerStatus;
  source?: string | null;
  dealerId?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomerAddress {
  id: string;
  label?: string | null;
  line1: string;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  country?: string | null;
  isPrimary?: boolean;
  isServiceLocation?: boolean;
}

export interface CustomerContact {
  id: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  relation?: string | null;
  isPrimary?: boolean;
}

export interface CustomerProduct {
  id: string;
  productModelId: string;
  serialNumber?: string | null;
  purchaseDate?: string | null;
  warrantyStart?: string | null;
  warrantyEnd?: string | null;
  warrantyRegNo?: string | null;
  productModel?: { id: string; name?: string; modelCode?: string; code?: string } | null;
}

export interface CustomerDetail extends Customer {
  addresses?: CustomerAddress[];
  contacts?: CustomerContact[];
  products?: CustomerProduct[];
  customerProducts?: CustomerProduct[];
}

export interface CreateCustomerInput {
  fullName: string;
  primaryPhone: string;
  altPhone?: string;
  email?: string;
  source?: string;
  status?: string;
  dealerId?: string;
  notes?: string;
}

export type UpdateCustomerInput = Partial<Pick<Customer, 'fullName' | 'primaryPhone' | 'status'>> & {
  altPhone?: string | null;
  email?: string | null;
  notes?: string | null;
};

export type CustomerListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  status?: string;
  search?: string;
}

export const customersService = {
  list(params?: CustomerListParams): Promise<Paginated<Customer>> {
    return api.list<Customer>('/customers', params);
  },
  get(id: string): Promise<CustomerDetail> {
    return api.get<CustomerDetail>(`/customers/${id}`);
  },
  create(input: CreateCustomerInput): Promise<Customer> {
    return api.post<Customer>('/customers', input);
  },
  update(id: string, input: UpdateCustomerInput): Promise<Customer> {
    return api.patch<Customer>(`/customers/${id}`, input);
  },
  async duplicates(phone: string): Promise<Customer[]> {
    return pluckArray<Customer>(await api.get('/customers/duplicates', { query: { phone } }), 'duplicates');
  },
  merge(input: { survivingCustomerId: string; mergedCustomerId: string; reasonCodeId?: string; note?: string }) {
    return api.post('/customers/merge', input);
  },
  addAddress(id: string, input: Record<string, unknown>) {
    return api.post(`/customers/${id}/addresses`, input);
  },
  addContact(id: string, input: Record<string, unknown>) {
    return api.post(`/customers/${id}/contacts`, input);
  },
  addProduct(id: string, input: Record<string, unknown>) {
    return api.post(`/customers/${id}/products`, input);
  },
};
