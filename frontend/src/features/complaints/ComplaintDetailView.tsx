'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Check, X, ShieldCheck, Ban, CreditCard, QrCode, Flag } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { DetailShell } from '@/components/layout/DetailShell';
import { DescriptionList } from '@/components/common/DescriptionList';
import { DocumentButton } from '@/components/common/DocumentButton';
import { Timeline, type TimelineEntry } from '@/components/common/Timeline';
import { EvidenceGallery } from '@/components/common/Evidence';
import { FormModal } from '@/components/forms/FormModal';
import {
  Card,
  CardTitle,
  CardDescription,
  StatusBadge,
  Badge,
  Button,
  Input,
  Textarea,
  LoadingState,
  ErrorState,
  EmptyState,
  type TabItem,
} from '@/components/ui';
import { complaintsService } from '@/services/complaints.service';
import { fieldService } from '@/services/fieldservice.service';
import { StepTimeline } from '@/features/fieldservice/WorkflowTimeline';
import { formatDateTime, formatRelative, humanizeEnum } from '@/lib/format';
import { ComplaintActionBar } from './ComplaintActionBar';

const TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'customer', label: 'Customer & product' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'fieldservice', label: 'Field service' },
  { value: 'visits', label: 'Service visits' },
  { value: 'parts', label: 'Parts' },
  { value: 'reports', label: 'Reports & evidence' },
  { value: 'activity', label: 'Activity' },
];

export function ComplaintDetailView({ id }: { id: string }) {
  const { can } = useAuth();
  const [tab, setTab] = useState('overview');
  const [reloadKey, setReloadKey] = useState(0);
  const onChanged = () => setReloadKey((k) => k + 1);

  const detail = useApiResource(() => complaintsService.get(id), [id, reloadKey]);
  const history = useApiResource(() => complaintsService.history(id), [id, reloadKey]);
  const assignments = useApiResource(() => complaintsService.assignments(id), [id, reloadKey]);
  const parts = useApiResource(() => complaintsService.listParts(id), [id, reloadKey]);
  const visits = useApiResource(() => complaintsService.listVisits(id), [id, reloadKey]);
  const reports = useApiResource(() => complaintsService.listReports(id), [id, reloadKey]);

  if (detail.loading && !detail.data) return <LoadingState label="Loading complaint…" />;
  if (detail.error || !detail.data) return <ErrorState onRetry={detail.reload} />;

  const c = detail.data;

  return (
    <DetailShell
      breadcrumbs={[{ label: 'Complaints', href: '/complaints' }, { label: c.complaintNo }]}
      title={c.complaintNo}
      subtitle={c.customer ? `${c.customer.fullName} · ${c.customer.customerCode}` : undefined}
      backHref="/complaints"
      badges={
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={c.status} />
          <StatusBadge value={c.priority} kind="priority" />
          {c.slaBreached && <Badge tone="danger" dot>SLA breached</Badge>}
        </div>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <DocumentButton type="complaint-acknowledgement" id={c.id} label="Acknowledgement" />
          <DocumentButton type="job-sheet" id={c.id} label="Job sheet" previewOnly />
          <ComplaintActionBar complaint={c} onChanged={onChanged} />
        </div>
      }
      tabs={TABS}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardTitle className="mb-4">Complaint</CardTitle>
            <DescriptionList
              items={[
                { label: 'Status', value: <StatusBadge value={c.status} /> },
                { label: 'Priority', value: <StatusBadge value={c.priority} kind="priority" /> },
                { label: 'Branch', value: c.branch?.name ?? '—' },
                { label: 'Source', value: c.source ? humanizeEnum(c.source) : '—' },
                { label: 'Channel reference', value: c.channelReference ?? '—' },
                { label: 'Chargeable', value: c.isChargeable ? 'Yes' : 'No' },
                { label: 'Warranty status', value: c.warrantyStatus ? humanizeEnum(c.warrantyStatus) : '—' },
                { label: 'Defect reported', value: c.defectReported ?? '—', span: true },
              ]}
            />
          </Card>
          <Card>
            <CardTitle className="mb-4">SLA</CardTitle>
            <DescriptionList
              columns={1}
              items={[
                { label: 'Policy', value: c.slaPolicy?.name ?? '—' },
                {
                  label: 'Response due',
                  value: c.slaResponseDueAt ? `${formatDateTime(c.slaResponseDueAt)} (${formatRelative(c.slaResponseDueAt)})` : '—',
                },
                {
                  label: 'Resolution due',
                  value: c.slaResolutionDueAt ? `${formatDateTime(c.slaResolutionDueAt)} (${formatRelative(c.slaResolutionDueAt)})` : '—',
                },
                { label: 'Breached', value: c.slaBreached ? <Badge tone="danger">Yes</Badge> : <Badge tone="success">No</Badge> },
                { label: 'Logged', value: formatDateTime(c.createdAt) },
                { label: 'Last updated', value: c.updatedAt ? formatDateTime(c.updatedAt) : '—' },
              ]}
            />
          </Card>
        </div>
      )}

      {tab === 'customer' && (
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3">
            <CardTitle>Customer</CardTitle>
            {c.customer && (
              <Link
                href={`/customers/${c.customer.id}`}
                className="focus-ring inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline"
              >
                Open customer <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </Link>
            )}
          </div>
          {c.customer ? (
            <DescriptionList
              items={[
                { label: 'Name', value: c.customer.fullName },
                { label: 'Customer code', value: c.customer.customerCode },
                { label: 'Primary phone', value: c.customer.primaryPhone ?? '—' },
              ]}
            />
          ) : (
            <EmptyState title="No customer linked" />
          )}
        </Card>
      )}

      {tab === 'assignment' && (
        <AssignmentsTab
          loading={assignments.loading}
          error={Boolean(assignments.error)}
          onRetry={assignments.reload}
          rows={assignments.data ?? []}
        />
      )}

      {tab === 'fieldservice' && (
        <FieldServiceTab id={id} canVerify={can('complaint:verify')} onChanged={onChanged} reloadKey={reloadKey} />
      )}

      {tab === 'visits' && (
        <VisitsTab
          loading={visits.loading}
          error={Boolean(visits.error)}
          onRetry={visits.reload}
          rows={visits.data ?? c.visits ?? []}
          reloadKey={reloadKey}
        />
      )}

      {tab === 'parts' && (
        <PartsTab
          loading={parts.loading}
          error={Boolean(parts.error)}
          onRetry={parts.reload}
          rows={parts.data ?? []}
          canManage={can('complaint:parts')}
          onChanged={onChanged}
        />
      )}

      {tab === 'reports' && (
        <ReportsTab
          loading={reports.loading}
          error={Boolean(reports.error)}
          onRetry={reports.reload}
          rows={reports.data ?? c.reports ?? []}
          canVerify={can('complaint:verify')}
          onChanged={onChanged}
        />
      )}

      {tab === 'activity' && (
        <Card>
          <CardTitle className="mb-4">Activity timeline</CardTitle>
          {history.loading && !history.data ? (
            <LoadingState label="Loading activity…" />
          ) : history.error ? (
            <ErrorState onRetry={history.reload} />
          ) : (
            <Timeline
              entries={(history.data ?? []).map<TimelineEntry>((h) => ({
                title: `${h.fromStatus ? `${humanizeEnum(h.fromStatus)} → ` : ''}${humanizeEnum(h.toStatus)}`,
                time: formatDateTime(h.changedAt),
                description: h.note ?? undefined,
                tone: 'primary',
              }))}
              emptyLabel="No status changes yet"
            />
          )}
        </Card>
      )}
    </DetailShell>
  );
}

/* ---------- tab bodies ---------- */

function AssignmentsTab({
  rows,
  loading,
  error,
  onRetry,
}: {
  rows: Array<{ id: string; technicianId: string; status: string; assignedAt: string; acceptedAt?: string | null; rejectedAt?: string | null; rejectNote?: string | null; slaDueAt?: string | null }>;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  if (loading && rows.length === 0) return <LoadingState label="Loading assignments…" />;
  if (error) return <ErrorState onRetry={onRetry} />;
  if (rows.length === 0)
    return (
      <Card>
        <EmptyState title="No assignments yet" description="Assign a technician from the Actions menu." />
      </Card>
    );
  return (
    <div className="flex flex-col gap-3">
      {rows.map((a) => (
        <Card key={a.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <StatusBadge value={a.status} />
              <span className="font-mono text-xs text-ink-subtle">tech: {a.technicianId.slice(0, 8)}…</span>
            </div>
            {a.rejectNote && <p className="mt-1 text-sm text-ink-muted">Reject note: {a.rejectNote}</p>}
          </div>
          <DescriptionList
            className="sm:w-auto"
            columns={3}
            items={[
              { label: 'Assigned', value: formatDateTime(a.assignedAt) },
              { label: 'Accepted', value: a.acceptedAt ? formatDateTime(a.acceptedAt) : '—' },
              { label: 'SLA due', value: a.slaDueAt ? formatDateTime(a.slaDueAt) : '—' },
            ]}
          />
        </Card>
      ))}
    </div>
  );
}

function VisitsTab({
  rows,
  loading,
  error,
  onRetry,
  reloadKey,
}: {
  rows: Array<{ id: string; visitNo: number; status: string; scheduledAt?: string | null; checkInAt?: string | null; checkOutAt?: string | null }>;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  reloadKey: number;
}) {
  if (loading && rows.length === 0) return <LoadingState label="Loading visits…" />;
  if (error) return <ErrorState onRetry={onRetry} />;
  if (rows.length === 0)
    return (
      <Card>
        <EmptyState
          title="No visits yet"
          description="Schedule a visit from the Actions menu. Visits are progressed through the technician workflow (check-in, OTP, evidence, report)."
        />
      </Card>
    );
  return (
    <div className="flex flex-col gap-3">
      {rows.map((v) => (
        <Card key={v.id} className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-ink">Visit #{v.visitNo}</span>
              <StatusBadge value={v.status} />
            </div>
            <DescriptionList
              columns={3}
              items={[
                { label: 'Scheduled', value: v.scheduledAt ? formatDateTime(v.scheduledAt) : '—' },
                { label: 'Checked in', value: v.checkInAt ? formatDateTime(v.checkInAt) : '—' },
                { label: 'Checked out', value: v.checkOutAt ? formatDateTime(v.checkOutAt) : '—' },
              ]}
            />
          </div>
          <div className="border-t border-border pt-3">
            <p className="mb-2 text-sm font-medium text-ink">Evidence</p>
            <EvidenceGallery
              entityType="VISIT"
              entityId={v.id}
              reloadKey={reloadKey}
              emptyLabel="No photos uploaded for this visit. Technicians attach evidence during the visit."
            />
          </div>
        </Card>
      ))}
    </div>
  );
}

function PartsTab({
  rows,
  loading,
  error,
  onRetry,
  canManage,
  onChanged,
}: {
  rows: Array<{ id: string; sparePartId: string; quantity: number; status: string; isChargeable?: boolean; createdAt: string }>;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  canManage: boolean;
  onChanged: () => void;
}) {
  const approve = useMutation((pid: string) => complaintsService.approvePart(pid), {
    successMessage: 'Part request approved',
    onSuccess: onChanged,
  });
  const reject = useMutation((pid: string) => complaintsService.rejectPart(pid, {}), {
    successMessage: 'Part request rejected',
    onSuccess: onChanged,
  });

  if (loading && rows.length === 0) return <LoadingState label="Loading parts…" />;
  if (error) return <ErrorState onRetry={onRetry} />;
  if (rows.length === 0)
    return (
      <Card>
        <EmptyState title="No parts requested" description="Raise a part request from the Actions menu." />
      </Card>
    );
  return (
    <div className="flex flex-col gap-3">
      {rows.map((p) => {
        const pending = p.status.toUpperCase() === 'REQUESTED' || p.status.toUpperCase() === 'PENDING';
        return (
          <Card key={p.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <StatusBadge value={p.status} />
                {p.isChargeable && <Badge tone="info">Chargeable</Badge>}
              </div>
              <p className="mt-1 text-sm text-ink-muted">
                Qty {p.quantity} · <span className="font-mono text-xs">{p.sparePartId.slice(0, 8)}…</span> · {formatDateTime(p.createdAt)}
              </p>
            </div>
            {canManage && pending && (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="success" leftIcon={Check} loading={approve.loading} onClick={() => approve.run(p.id)}>
                  Approve
                </Button>
                <Button size="sm" variant="ghost" leftIcon={X} loading={reject.loading} onClick={() => reject.run(p.id)}>
                  Reject
                </Button>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function FieldServiceTab({
  id,
  canVerify,
  onChanged,
  reloadKey,
}: {
  id: string;
  canVerify: boolean;
  onChanged: () => void;
  reloadKey: number;
}) {
  const wf = useApiResource(() => fieldService.workflow(id), [id, reloadKey]);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');

  const approve = useMutation(() => fieldService.approveWork(id), { successMessage: 'Work approved', onSuccess: onChanged });
  const reject = useMutation(() => fieldService.rejectWork(id, rejectReason), {
    successMessage: 'Sent back for correction',
    onSuccess: () => { setRejectOpen(false); setRejectReason(''); onChanged(); },
  });
  const override = useMutation(() => fieldService.reachOverride(wf.data!.visit!.id, overrideReason), {
    successMessage: 'Arrival verified by override',
    onSuccess: () => { setOverrideOpen(false); setOverrideReason(''); onChanged(); },
  });
  const savePayment = useMutation(
    () => fieldService.setPayment(id, {
      amount: amount ? Number(amount) : undefined,
      method: method || undefined,
      reference: reference || undefined,
    }),
    { successMessage: 'Payment details saved', onSuccess: onChanged },
  );
  const confirmPayment = useMutation(
    () => fieldService.confirmPayment(id, { method: method || undefined, reference: reference || undefined }),
    { successMessage: 'Payment confirmed', onSuccess: onChanged },
  );
  const failPayment = useMutation(() => fieldService.failPayment(id, reference || undefined), {
    successMessage: 'Payment marked failed',
    onSuccess: onChanged,
  });
  const qr = useApiResource(
    () => (wf.data?.payment?.status === 'CONFIRMED' ? fieldService.feedbackQr(id) : Promise.resolve(null)),
    [id, wf.data?.payment?.status, reloadKey],
  );

  if (wf.loading && !wf.data) return <LoadingState label="Loading field-service workflow…" />;
  if (wf.error || !wf.data) return <ErrorState onRetry={wf.reload} />;

  const w = wf.data;
  const status = w.complaint.status.toUpperCase();
  const visit = w.visit;
  const reachUnverified = visit && !['VERIFIED', 'MANUAL_ADMIN_OVERRIDE'].includes(visit.reachVerification ?? '') && Boolean(visit.reachedAt) && !visit.workStartedAt;
  const payment = w.payment;
  const paymentConfirmed = payment?.status === 'CONFIRMED';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {/* Progress */}
      <Card className="lg:col-span-1">
        <CardTitle className="mb-4">Workflow progress</CardTitle>
        <StepTimeline steps={w.steps} />
      </Card>

      <div className="flex flex-col gap-5 lg:col-span-2">
        {/* Arrival verification / override */}
        {visit && (
          <Card className="flex flex-col gap-3">
            <CardTitle className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-primary" aria-hidden /> Arrival verification
            </CardTitle>
            <DescriptionList
              columns={2}
              items={[
                { label: 'Reached at', value: visit.reachedAt ? formatDateTime(visit.reachedAt) : '—' },
                { label: 'Verification', value: visit.reachVerification ? humanizeEnum(visit.reachVerification) : '—' },
                { label: 'Distance from address', value: visit.reachDistanceMeters != null ? `${Math.round(visit.reachDistanceMeters)} m` : '—' },
                { label: 'Work started', value: visit.workStartedAt ? formatDateTime(visit.workStartedAt) : '—' },
              ]}
            />
            {canVerify && reachUnverified && (
              <div className="flex items-start gap-3 rounded-md bg-warning-soft p-3">
                <p className="min-w-0 flex-1 text-sm text-warning-ink">
                  Automatic verification did not confirm arrival. You can override and verify the technician&apos;s arrival with a reason (audited).
                </p>
                <Button size="sm" variant="secondary" onClick={() => setOverrideOpen(true)}>
                  Override &amp; verify
                </Button>
              </div>
            )}
          </Card>
        )}

        {/* Work verification */}
        <Card className="flex flex-col gap-3">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden /> Work verification
          </CardTitle>
          {status === 'COMPLETED' ? (
            <>
              <CardDescription>The technician has submitted completed work. Verify to move the job to payment, or send it back for correction.</CardDescription>
              {canVerify ? (
                <div className="flex gap-2">
                  <Button variant="success" leftIcon={Check} loading={approve.loading} onClick={() => approve.run()}>
                    Approve work
                  </Button>
                  <Button variant="ghost" leftIcon={Ban} onClick={() => setRejectOpen(true)}>
                    Send back
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-ink-subtle">You don&apos;t have permission to verify work.</p>
              )}
            </>
          ) : ['VERIFIED', 'CLOSED'].includes(status) ? (
            <p className="text-sm text-success-ink">Work approved.</p>
          ) : (
            <p className="text-sm text-ink-subtle">Waiting for the technician to submit completed work.</p>
          )}
        </Card>

        {/* Payment */}
        <Card className="flex flex-col gap-3">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-primary" aria-hidden /> Payment
          </CardTitle>
          {!['VERIFIED', 'CLOSED'].includes(status) ? (
            <p className="text-sm text-ink-subtle">Payment opens once the work is approved.</p>
          ) : payment ? (
            <>
              <DescriptionList
                columns={2}
                items={[
                  { label: 'Status', value: <StatusBadge value={payment.status} /> },
                  { label: 'Amount', value: `₹${payment.amount}` },
                  { label: 'Method', value: payment.method ?? '—' },
                  { label: 'Reference', value: payment.reference ?? '—' },
                  { label: 'Confirmed at', value: payment.confirmedAt ? formatDateTime(payment.confirmedAt) : '—' },
                ]}
              />
              {canVerify && !paymentConfirmed && (
                <div className="flex flex-col gap-2 border-t border-border pt-3">
                  <p className="text-sm text-ink-muted">
                    No payment provider is configured — confirmation is a manual, audited action. Record the amount, method and reference, then confirm.
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Input label="Amount (₹)" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(payment.amount)} />
                    <Input label="Method" value={method} onChange={(e) => setMethod(e.target.value)} placeholder="CASH / UPI / CARD" />
                    <Input label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="txn / receipt no." />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" loading={savePayment.loading} onClick={() => savePayment.run()}>
                      Save details
                    </Button>
                    <Button variant="success" leftIcon={Check} loading={confirmPayment.loading} onClick={() => confirmPayment.run()}>
                      Confirm payment
                    </Button>
                    <Button variant="ghost" leftIcon={X} loading={failPayment.loading} onClick={() => failPayment.run()}>
                      Mark failed
                    </Button>
                  </div>
                </div>
              )}
              {paymentConfirmed && <p className="text-sm text-success-ink">Payment confirmed.</p>}
            </>
          ) : (
            <p className="text-sm text-ink-subtle">Preparing payment record…</p>
          )}
        </Card>

        {/* Feedback */}
        <Card className="flex flex-col gap-3">
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-primary" aria-hidden /> Customer feedback
          </CardTitle>
          {!paymentConfirmed ? (
            <p className="text-sm text-ink-subtle">The feedback code is generated once payment is confirmed.</p>
          ) : w.feedback?.submitted ? (
            <p className="text-sm text-success-ink">Feedback received{w.feedback.rating != null ? ` · rating ${w.feedback.rating}/5` : ''}.</p>
          ) : qr.loading ? (
            <LoadingState label="Loading feedback code…" />
          ) : qr.data ? (
            <div className="flex flex-col items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr.data.qrDataUrl} alt="Customer feedback QR code" className="h-40 w-40 rounded-md bg-white p-2 shadow-neu-sm" />
              <a href={qr.data.url} target="_blank" rel="noreferrer" className="break-all text-center text-xs text-primary underline">
                {qr.data.url}
              </a>
              <p className="text-xs text-ink-subtle">Waiting for the customer to submit feedback.</p>
            </div>
          ) : (
            <EmptyState icon={QrCode} title="Feedback code unavailable" />
          )}
        </Card>
      </div>

      {/* Modals */}
      <FormModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Send work back for correction"
        description="The technician will be notified and can resubmit. Evidence is preserved."
        onSubmit={(e) => { e.preventDefault(); void reject.run(); }}
        submitLabel="Send back"
        submitting={reject.loading}
        submitDisabled={!rejectReason.trim()}
        error={reject.error}
        destructive
      >
        <Textarea label="Reason" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} required />
      </FormModal>

      <FormModal
        open={overrideOpen}
        onClose={() => setOverrideOpen(false)}
        title="Override arrival verification"
        description="Record why you are manually verifying the technician's arrival. This is audited."
        onSubmit={(e) => { e.preventDefault(); void override.run(); }}
        submitLabel="Override & verify"
        submitting={override.loading}
        submitDisabled={!overrideReason.trim()}
        error={override.error}
      >
        <Textarea label="Reason for override" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} required />
      </FormModal>
    </div>
  );
}

function ReportsTab({
  rows,
  loading,
  error,
  onRetry,
  canVerify,
  onChanged,
}: {
  rows: Array<{ id: string; status: string; submittedAt?: string | null; verifiedAt?: string | null; summary?: string | null }>;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  canVerify: boolean;
  onChanged: () => void;
}) {
  const verify = useMutation((rid: string) => complaintsService.verifyReport(rid, {}), {
    successMessage: 'Report verified',
    onSuccess: onChanged,
  });
  const reject = useMutation((rid: string) => complaintsService.rejectReport(rid, {}), {
    successMessage: 'Report rejected',
    onSuccess: onChanged,
  });

  if (loading && rows.length === 0) return <LoadingState label="Loading reports…" />;
  if (error) return <ErrorState onRetry={onRetry} />;
  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState
          title="No job reports yet"
          description="Job reports are submitted by the technician during a visit. Manager verification (Completed → Verified) acts on a submitted report."
        />
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {rows.map((r) => {
        const submitted = r.status.toUpperCase() === 'SUBMITTED';
        return (
          <Card key={r.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <StatusBadge value={r.status} />
              </div>
              {r.summary && <p className="mt-1 text-sm text-ink-muted">{r.summary}</p>}
              <p className="mt-1 text-xs text-ink-subtle">
                {r.submittedAt ? `Submitted ${formatDateTime(r.submittedAt)}` : 'Not submitted'}
                {r.verifiedAt ? ` · Verified ${formatDateTime(r.verifiedAt)}` : ''}
              </p>
            </div>
            {canVerify && submitted && (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="success" leftIcon={Check} loading={verify.loading} onClick={() => verify.run(r.id)}>
                  Verify
                </Button>
                <Button size="sm" variant="ghost" leftIcon={X} loading={reject.loading} onClick={() => reject.run(r.id)}>
                  Reject
                </Button>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
