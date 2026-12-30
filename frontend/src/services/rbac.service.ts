import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import type { Paginated } from '@/types/api';

export interface Permission {
  key: string;
  module?: string | null;
  action?: string | null;
  description?: string | null;
}

export interface DirectoryUser {
  id: string;
  email: string;
  fullName: string;
  principalType: string;
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'PENDING';
  dealerId?: string | null;
  homeBranchId?: string | null;
  mustResetPwd?: boolean;
  createdAt: string;
  roles: { key: string; name: string }[];
  scopes: { id: string; scopeType: string; branchId?: string | null; dealerId?: string | null; refId?: string | null }[];
}

export interface Role {
  key: string;
  name: string;
  description?: string | null;
  isAssignable?: boolean;
  permissions?: string[];
  permissionKeys?: string[];
}

export interface CreatedUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  status: string;
  homeBranchId?: string | null;
  mustResetPwd?: boolean;
  createdAt: string;
  roles: string[];
}

export interface CreateUserInput {
  email: string;
  fullName: string;
  phone?: string;
  temporaryPassword: string;
  roleKeys?: string[];
  homeBranchId?: string;
  mustResetPwd?: boolean;
  scopes?: { scopeType: string; branchId?: string; dealerId?: string; refId?: string }[];
}

export const rbacService = {
  /** Create an internal user account with an admin-set temporary password. */
  createUser(input: CreateUserInput) {
    return api.post<CreatedUser>('/rbac/users', input);
  },
  async roles(): Promise<Role[]> {
    return pluckArray<Role>(await api.get('/rbac/roles'), 'roles');
  },
  async permissions(): Promise<Permission[]> {
    return pluckArray<Permission>(await api.get('/rbac/permissions'), 'permissions');
  },
  createRole(input: { key: string; name: string; description?: string; isAssignable?: boolean; permissionKeys?: string[] }) {
    return api.post<Role>('/rbac/roles', input);
  },
  setRolePermissions(roleKey: string, permissionKeys: string[]) {
    return api.put(`/rbac/roles/${roleKey}/permissions`, { permissionKeys });
  },
  assignRole(userId: string, roleKey: string) {
    return api.post(`/rbac/users/${userId}/roles`, { roleKey });
  },
  removeRole(userId: string, roleKey: string) {
    return api.del(`/rbac/users/${userId}/roles/${roleKey}`);
  },
  grantScope(userId: string, body: { scopeType: string; branchId?: string; dealerId?: string; refId?: string }) {
    return api.post(`/rbac/users/${userId}/scopes`, body);
  },
  revokeScope(userId: string, scopeGrantId: string) {
    return api.del(`/rbac/users/${userId}/scopes/${scopeGrantId}`);
  },
  users(params?: { page?: number; pageSize?: number; status?: string; roleKey?: string; search?: string }): Promise<Paginated<DirectoryUser>> {
    return api.list<DirectoryUser>('/rbac/users', params);
  },
};
