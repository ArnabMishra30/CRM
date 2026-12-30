import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import type { Paginated } from '@/types/api';

export type TechnicianStanding = 'GOOD' | 'WATCH' | 'BLOCKED';
export type TechnicianStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'PENDING';

export interface Technician {
  id: string;
  code?: string | null;
  userId: string;
  branchId?: string | null;
  status: TechnicianStatus;
  standing: TechnicianStanding;
  user?: { id: string; fullName: string; email: string; phone?: string | null } | null;
  branch?: { id: string; name: string } | null;
}

export interface Skill {
  id: string;
  code: string;
  name: string;
}

export interface TechnicianSkill {
  id: string;
  skillId: string;
  level?: 'TRAINEE' | 'STANDARD' | 'EXPERT';
  skill?: Skill | null;
}

export interface TechnicianDetail extends Technician {
  skills?: TechnicianSkill[];
  technicianSkills?: TechnicianSkill[];
}

export interface Attendance {
  id: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'LEAVE' | 'HALF_DAY';
  checkInAt?: string | null;
  checkOutAt?: string | null;
  note?: string | null;
}

export interface PerformanceSignal {
  id: string;
  technicianId: string;
  type: 'DELAY' | 'REJECT' | 'REOPEN' | 'BEHAVIOR_COMPLAINT' | 'QUALITY';
  weight: number;
  complaintId?: string | null;
  note?: string | null;
  createdAt: string;
}

export type TechnicianListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  standing?: TechnicianStanding;
  branchId?: string;
}

export const techniciansService = {
  list(params?: TechnicianListParams): Promise<Paginated<Technician>> {
    return api.list<Technician>('/technicians', params);
  },
  get(id: string): Promise<TechnicianDetail> {
    return api.get<TechnicianDetail>(`/technicians/${id}`);
  },
  create(input: { userId: string; code?: string; branchId?: string; status?: string }) {
    return api.post<Technician>('/technicians', input);
  },
  update(id: string, input: Record<string, unknown>) {
    return api.patch<Technician>(`/technicians/${id}`, input);
  },
  async skills(): Promise<Skill[]> {
    return pluckArray<Skill>(await api.get('/technicians/skills'), 'skills');
  },
  createSkill(input: { code: string; name: string }) {
    return api.post<Skill>('/technicians/skills', input);
  },
  assignSkill(id: string, input: { skillId: string; level?: string }) {
    return api.post(`/technicians/${id}/skills`, input);
  },
  removeSkill(id: string, skillId: string) {
    return api.del(`/technicians/${id}/skills/${skillId}`);
  },
  markAttendance(id: string, input: Record<string, unknown>) {
    return api.post(`/technicians/${id}/attendance`, input);
  },
  async listAttendance(id: string, params?: { from?: string; to?: string }): Promise<Attendance[]> {
    return pluckArray<Attendance>(await api.get(`/technicians/${id}/attendance`, { query: params }), 'attendance');
  },
  recordSignal(id: string, input: Record<string, unknown>) {
    return api.post(`/technicians/${id}/signals`, input);
  },
  listSignals(id: string, params?: { page?: number; pageSize?: number; type?: string }): Promise<Paginated<PerformanceSignal>> {
    return api.list<PerformanceSignal>(`/technicians/${id}/signals`, params);
  },
};
