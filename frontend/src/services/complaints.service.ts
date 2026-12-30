import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import type { Paginated } from '@/types/api';
import type { ComplaintListItem, ComplaintPriority } from '@/types/domain';

export type { ComplaintListItem, ComplaintPriority } from '@/types/domain';

export type ComplaintListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: 'createdAt' | 'priority' | 'status' | 'slaResolutionDueAt' | 'complaintNo';
  sortDir?: 'asc' | 'desc';
  status?: string;
  priority?: ComplaintPriority;
  branchId?: string;
  customerId?: string;
  breached?: boolean;
  search?: string;
}

export interface ComplaintDetail extends ComplaintListItem {
  customerProductId?: string | null;
  serviceAddressId?: string | null;
  dealerId?: string | null;
  serviceCategoryId?: string | null;
  complaintTypeId?: string | null;
  source?: string | null;
  channelReference?: string | null;
  defectReported?: string | null;
  isChargeable?: boolean;
  serviceCharge?: string | number | null;
  serviceChargeGstPct?: string | number | null;
  serviceChargeGstInclusive?: boolean | null;
  warrantyStatus?: string | null;
  amcContractId?: string | null;
  slaResponseDueAt?: string | null;
  currentAssignmentId?: string | null;
  updatedAt?: string;
  /**
   * Optional relations included on the detail payload when present. Full lists
   * are also available via GET /complaints/:id/visits and /:id/reports.
   */
  visits?: Visit[];
  reports?: JobReportRef[];
}

export interface JobReportRef {
  id: string;
  status: string;
  submittedAt?: string | null;
  verifiedAt?: string | null;
  summary?: string | null;
}

export interface StatusHistoryEntry {
  id: string;
  fromStatus?: string | null;
  toStatus: string;
  note?: string | null;
  changedAt: string;
  changedByUserId?: string | null;
}

export interface Assignment {
  id: string;
  complaintId: string;
  technicianId: string;
  status: string;
  assignedAt: string;
  acceptedAt?: string | null;
  rejectedAt?: string | null;
  rejectNote?: string | null;
  slaDueAt?: string | null;
}

export interface PartRequest {
  id: string;
  complaintId: string;
  sparePartId: string;
  quantity: number;
  status: string;
  isChargeable?: boolean;
  createdAt: string;
}

export interface Visit {
  id: string;
  complaintId: string;
  visitNo: number;
  status: string;
  scheduledAt?: string | null;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  reachedAt?: string | null;
  workStartedAt?: string | null;
  workCompletedAt?: string | null;
}

export interface CreateComplaintInput {
  customerId: string;
  branchId: string;
  customerProductId?: string;
  serviceAddressId?: string;
  dealerId?: string;
  serviceCategoryId?: string;
  complaintTypeId?: string;
  priority?: ComplaintPriority;
  source?: string;
  channelReference?: string;
  defectReported?: string;
  amcContractId?: string;
  isChargeable?: boolean;
}

export const complaintsService = {
  list(params?: ComplaintListParams): Promise<Paginated<ComplaintListItem>> {
    return api.list<ComplaintListItem>('/complaints', params);
  },
  get(id: string): Promise<ComplaintDetail> {
    return api.get<ComplaintDetail>(`/complaints/${id}`);
  },
  async history(id: string): Promise<StatusHistoryEntry[]> {
    return pluckArray<StatusHistoryEntry>(await api.get(`/complaints/${id}/history`), 'history');
  },
  create(input: CreateComplaintInput): Promise<ComplaintDetail> {
    return api.post<ComplaintDetail>('/complaints', input);
  },

  // lifecycle
  validate(id: string, body: Record<string, unknown>) {
    return api.post(`/complaints/${id}/validate`, body);
  },
  cancel(id: string, body: { reasonCodeId?: string; note?: string }) {
    return api.post(`/complaints/${id}/cancel`, body);
  },
  reopen(id: string, body: { reasonCodeId?: string; note?: string }) {
    return api.post(`/complaints/${id}/reopen`, body);
  },
  close(id: string, body: { note?: string }) {
    return api.post(`/complaints/${id}/close`, body);
  },

  // assignment
  async assignments(id: string): Promise<Assignment[]> {
    return pluckArray<Assignment>(await api.get(`/complaints/${id}/assignments`), 'assignments');
  },
  assign(
    id: string,
    body: {
      technicianId: string;
      slaDueAt?: string;
      serviceCharge?: number;
      serviceChargeGstPct?: number;
      serviceChargeGstInclusive?: boolean;
    },
  ) {
    return api.post(`/complaints/${id}/assign`, body);
  },
  reassign(id: string, body: { technicianId: string; reasonCodeId?: string; note?: string }) {
    return api.post(`/complaints/${id}/reassign`, body);
  },
  respond(id: string, body: { decision: 'ACCEPT' | 'REJECT'; rejectReasonId?: string; rejectNote?: string }) {
    return api.post(`/complaints/${id}/respond`, body);
  },

  // visits & otp
  async listVisits(id: string): Promise<Visit[]> {
    return pluckArray<Visit>(await api.get(`/complaints/${id}/visits`), 'visits');
  },
  scheduleVisit(id: string, body: { scheduledAt?: string; technicianId?: string }): Promise<Visit> {
    return api.post<Visit>(`/complaints/${id}/visits`, body);
  },
  checkIn(visitId: string, body: Record<string, unknown>) {
    return api.post(`/complaints/visits/${visitId}/check-in`, body);
  },
  /** Field-service: technician reached the site (server timestamp + optional GPS). */
  markReached(visitId: string, body: { latitude?: number; longitude?: number; accuracy?: number } = {}) {
    return api.post<Visit>(`/complaints/visits/${visitId}/reached`, body);
  },
  /** Field-service: start work (server timestamp + optional GPS + work notes). */
  startWork(visitId: string, body: { latitude?: number; longitude?: number; workNotes?: string } = {}) {
    return api.post<Visit>(`/complaints/visits/${visitId}/start-work`, body);
  },
  /** Field-service: complete work (server timestamp + optional GPS + work notes). */
  completeWork(visitId: string, body: { latitude?: number; longitude?: number; workNotes?: string } = {}) {
    return api.post<Visit>(`/complaints/visits/${visitId}/complete-work`, body);
  },
  checkOut(visitId: string, body: Record<string, unknown>) {
    return api.post(`/complaints/visits/${visitId}/check-out`, body);
  },
  abortVisit(visitId: string, body: Record<string, unknown>) {
    return api.post(`/complaints/visits/${visitId}/abort`, body);
  },
  addProof(visitId: string, body: Record<string, unknown>) {
    return api.post(`/complaints/visits/${visitId}/proofs`, body);
  },
  otpGenerate(visitId: string, body: { phone: string; purpose?: string }) {
    return api.post(`/complaints/visits/${visitId}/otp`, body);
  },
  otpResend(visitId: string, body: { phone?: string; purpose?: string }) {
    return api.post(`/complaints/visits/${visitId}/otp/resend`, body);
  },
  otpVerify(visitId: string, body: { code: string; purpose?: string }) {
    return api.post(`/complaints/visits/${visitId}/otp/verify`, body);
  },

  // job reports
  async listReports(id: string): Promise<JobReportRef[]> {
    return pluckArray<JobReportRef>(await api.get(`/complaints/${id}/reports`), 'reports');
  },
  draftReport(id: string, body: Record<string, unknown>): Promise<{ id: string }> {
    return api.post<{ id: string }>(`/complaints/${id}/reports`, body);
  },
  submitReport(reportId: string) {
    return api.post(`/complaints/reports/${reportId}/submit`, {});
  },
  verifyReport(reportId: string, body: { note?: string }) {
    return api.post(`/complaints/reports/${reportId}/verify`, body);
  },
  rejectReport(reportId: string, body: { rejectionReasonId?: string; rejectionNote?: string }) {
    return api.post(`/complaints/reports/${reportId}/reject`, body);
  },

  // parts
  async listParts(id: string): Promise<PartRequest[]> {
    return pluckArray<PartRequest>(await api.get(`/complaints/${id}/parts`), 'parts');
  },
  requestPart(id: string, body: { sparePartId: string; quantity?: number; isChargeable?: boolean; visitId?: string }) {
    return api.post(`/complaints/${id}/parts`, body);
  },
  approvePart(partRequestId: string) {
    return api.post(`/complaints/parts/${partRequestId}/approve`, {});
  },
  rejectPart(partRequestId: string, body: { rejectionReasonId?: string }) {
    return api.post(`/complaints/parts/${partRequestId}/reject`, body);
  },

  // escalations
  raiseEscalation(id: string, body: Record<string, unknown>) {
    return api.post(`/complaints/${id}/escalations`, body);
  },
  transitionEscalation(escalationId: string, body: { toStatus: 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'; note?: string }) {
    return api.post(`/complaints/escalations/${escalationId}/transition`, body);
  },
};
