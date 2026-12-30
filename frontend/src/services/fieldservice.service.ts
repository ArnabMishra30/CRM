import { api } from '@/lib/api-client';

/**
 * Guided field-service workflow client. Wraps the backend `/field-service/*`
 * endpoints (authenticated) and the `/public/feedback/*` endpoints (no auth,
 * used by the customer feedback page). The backend remains the authority for
 * every transition; this only renders the state and the single next action.
 */

export type NextAction =
  | 'ACCEPT_JOB'
  | 'MARK_REACHED'
  | 'START_WORK'
  | 'AWAIT_REACH_OVERRIDE'
  | 'COMPLETE_WORK'
  | 'AWAIT_ADMIN_APPROVAL'
  | 'AWAIT_PAYMENT'
  | 'AWAIT_FEEDBACK'
  | 'FINAL_SUBMIT'
  | 'DONE'
  | null;

export interface WorkflowStep {
  key: string;
  label: string;
  at: string | null;
  info?: string | null;
}

export interface JobWorkflow {
  complaint: {
    id: string;
    complaintNo: string;
    status: string;
    customer: { id: string; fullName: string; primaryPhone?: string | null } | null;
  };
  visit: {
    id: string;
    status: string;
    reachedAt: string | null;
    reachVerification: string | null;
    reachDistanceMeters: number | null;
    workStartedAt: string | null;
    workCompletedAt: string | null;
  } | null;
  payment: { status: string; amount: number; method?: string | null; reference?: string | null; confirmedAt?: string | null } | null;
  feedback: { submitted: boolean; rating: number | null; hasToken: boolean } | null;
  steps: WorkflowStep[];
  nextAction: NextAction;
}

export interface JobPayment {
  status: 'PENDING' | 'PROCESSING' | 'CONFIRMED' | 'FAILED';
  amount: number;
  method?: string | null;
  reference?: string | null;
  confirmedAt?: string | null;
  saleId?: string | null;
  exists?: boolean;
}

export interface TrackingRow {
  complaintId: string;
  complaintNo: string;
  jobStatus: string;
  technician: { id: string; code?: string | null; name?: string | null };
  lastLocation: { latitude: number; longitude: number; accuracy?: number | null; recordedAt: string } | null;
  trackingStatus: 'LIVE' | 'STALE' | 'NO_DATA';
}

export interface TrackingResponse {
  mapProvider: string;
  mapNote: string;
  rows: TrackingRow[];
}

export interface FeedbackQr {
  url: string;
  qrDataUrl: string;
  submitted: boolean;
  rating: number | null;
  expiresAt: string;
}

export interface PublicFeedback {
  reference: string | null;
  submitted: boolean;
}

export interface Coords {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export const fieldService = {
  // Reads
  workflow: (complaintId: string) => api.get<JobWorkflow>(`/field-service/complaints/${complaintId}/workflow`),
  tracking: (branchId?: string) =>
    api.get<TrackingResponse>(`/field-service/tracking${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`),
  getPayment: (complaintId: string) => api.get<JobPayment>(`/field-service/complaints/${complaintId}/payment`),
  feedbackQr: (complaintId: string) => api.get<FeedbackQr>(`/field-service/complaints/${complaintId}/feedback-qr`),

  // Technician
  sendLocation: (visitId: string, body: Coords & { source?: string }) =>
    api.post(`/field-service/visits/${visitId}/location`, body),
  finalSubmit: (complaintId: string) => api.post<{ status: string }>(`/field-service/complaints/${complaintId}/final-submit`, {}),

  // Admin / manager
  reachOverride: (visitId: string, reason: string) => api.post(`/field-service/visits/${visitId}/reach-override`, { reason }),
  approveWork: (complaintId: string, note?: string) => api.post(`/field-service/complaints/${complaintId}/approve-work`, { note }),
  rejectWork: (complaintId: string, reason: string) => api.post(`/field-service/complaints/${complaintId}/reject-work`, { reason }),
  setPayment: (complaintId: string, body: { amount?: number; method?: string; reference?: string }) =>
    api.post<JobPayment>(`/field-service/complaints/${complaintId}/payment`, body),
  confirmPayment: (complaintId: string, body: { method?: string; reference?: string }) =>
    api.post(`/field-service/complaints/${complaintId}/payment/confirm`, body),
  failPayment: (complaintId: string, reason?: string) => api.post(`/field-service/complaints/${complaintId}/payment/fail`, { reason }),

  // Public (no auth)
  publicGetFeedback: (token: string) => api.get<PublicFeedback>(`/public/feedback/${token}`),
  publicSubmitFeedback: (token: string, body: { rating: number; experience?: string; comment?: string }) =>
    api.post(`/public/feedback/${token}`, body),
};

export default fieldService;
