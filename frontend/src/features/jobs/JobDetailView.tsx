'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Flag,
  PlayCircle,
  Receipt,
  Package,
  ShieldCheck,
  Clock,
  QrCode,
  Send,
  MapPin,
  AlertTriangle,
  Download,
  Share2,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { DetailShell } from '@/components/layout/DetailShell';
import { DescriptionList } from '@/components/common/DescriptionList';
import { EvidenceUploader, EvidenceGallery } from '@/components/common/Evidence';
import { FormModal } from '@/components/forms/FormModal';
import {
  Card,
  CardTitle,
  CardDescription,
  Button,
  Textarea,
  StatusBadge,
  Badge,
  LoadingState,
  ErrorState,
  EmptyState,
} from '@/components/ui';
import { complaintsService, type Visit } from '@/services/complaints.service';
import { fieldService, type NextAction } from '@/services/fieldservice.service';
import { salesService } from '@/services/sales.service';
import { documentsService } from '@/services/documents.service';
import { StepTimeline } from '@/features/fieldservice/WorkflowTimeline';
import { QuickSellModal } from '@/features/sales/QuickSellModal';
import { RequirePermission } from '@/components/auth/RequirePermission';

function getPosition(): Promise<{ latitude: number; longitude: number; accuracy: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });
}

const ACTIVE_STATUSES = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'];

function WaitingNote({
  tone,
  title,
  body,
  onRefresh,
}: {
  tone: 'info' | 'warning';
  title: string;
  body: string;
  onRefresh: () => void;
}) {
  const bg = tone === 'warning' ? 'bg-warning-soft' : 'bg-info-soft';
  const ink = tone === 'warning' ? 'text-warning-ink' : 'text-info-ink';
  return (
    <div className={`flex items-start gap-3 rounded-md ${bg} p-3`}>
      <Clock className={`mt-0.5 h-5 w-5 shrink-0 ${ink}`} aria-hidden />
      <div className="min-w-0 text-sm">
        <p className={`font-medium ${ink}`}>{title}</p>
        <p className="text-ink-muted">{body}</p>
        <Button className="mt-2" size="sm" variant="ghost" leftIcon={Clock} onClick={onRefresh}>
          Refresh
        </Button>
      </div>
    </div>
  );
}

export function JobDetailView({ id }: { id: string }) {
  const [reloadKey, setReloadKey] = useState(0);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const onChanged = useCallback(() => setReloadKey((k) => k + 1), []);

  const detail = useApiResource(() => complaintsService.get(id), [id, reloadKey]);
  const wf = useApiResource(() => fieldService.workflow(id), [id, reloadKey]);
  const bills = useApiResource(() => salesService.listByComplaint(id), [id, reloadKey]);

  // Resolve the active visit from the detail payload (needed for visit-scoped actions).
  const [visit, setVisit] = useState<Visit | null>(null);
  useEffect(() => {
    const vs = detail.data?.visits ?? [];
    if (vs.length > 0) {
      const open = vs.filter((v) => !v.checkOutAt);
      setVisit(open[open.length - 1] ?? vs[vs.length - 1]);
    }
  }, [detail.data]);

  // field state
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [startNote, setStartNote] = useState('');
  const [workText, setWorkText] = useState('');

  const nextAction: NextAction = wf.data?.nextAction ?? null;
  const wfVisitId = wf.data?.visit?.id ?? visit?.id ?? null;
  const status = (wf.data?.complaint.status ?? detail.data?.status ?? '').toUpperCase();
  const isActive = ACTIVE_STATUSES.includes(status);

  // Background location ping while the job is active and a visit exists. Honest:
  // if the browser denies location we stop pinging — we never fabricate coords.
  const pingVisitRef = useRef<string | null>(null);
  pingVisitRef.current = isActive ? wfVisitId : null;
  useEffect(() => {
    if (!isActive || !wfVisitId) return;
    let stopped = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    const ping = async () => {
      const vId = pingVisitRef.current;
      if (!vId || stopped) return;
      const pos = await getPosition();
      if (!pos) {
        if (timer) clearInterval(timer); // location denied/unavailable → stop quietly
        return;
      }
      try {
        await fieldService.sendLocation(vId, { ...pos, source: 'WATCH' });
      } catch {
        /* transient; next tick retries */
      }
    };
    void ping();
    timer = setInterval(() => void ping(), 45_000);
    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
    };
  }, [isActive, wfVisitId]);

  // mutations
  const accept = useMutation(() => complaintsService.respond(id, { decision: 'ACCEPT' }), {
    successMessage: 'Job accepted',
    onSuccess: onChanged,
  });
  const reject = useMutation(() => complaintsService.respond(id, { decision: 'REJECT', rejectNote: rejectNote || undefined }), {
    successMessage: 'Job rejected',
    onSuccess: () => {
      setRejectOpen(false);
      setRejectNote('');
      onChanged();
    },
  });
  const markReached = useMutation(
    async () => {
      // A visit must exist to mark arrival; auto-schedule one if the admin didn't.
      let v = visit;
      if (!v) {
        v = await complaintsService.scheduleVisit(id, {});
        setVisit(v);
      }
      const pos = await getPosition();
      return complaintsService.markReached(v.id, pos ? { latitude: pos.latitude, longitude: pos.longitude, accuracy: pos.accuracy } : {});
    },
    { successMessage: 'Arrival recorded', onSuccess: (v) => { if (v) setVisit(v); onChanged(); } },
  );
  const startWork = useMutation(
    async () => {
      const pos = await getPosition();
      return complaintsService.startWork(wfVisitId as string, {
        ...(pos ? { latitude: pos.latitude, longitude: pos.longitude } : {}),
        workNotes: startNote || undefined,
      });
    },
    { successMessage: 'Work started', onSuccess: (v) => { if (v) setVisit(v); setStartNote(''); onChanged(); } },
  );
  const completeWork = useMutation(
    async () => {
      const pos = await getPosition();
      return complaintsService.completeWork(wfVisitId as string, {
        ...(pos ? { latitude: pos.latitude, longitude: pos.longitude } : {}),
        workNotes: workText || undefined,
      });
    },
    { successMessage: 'Work completed and submitted', onSuccess: (v) => { if (v) setVisit(v); onChanged(); } },
  );
  const finalSubmit = useMutation(() => fieldService.finalSubmit(id), {
    successMessage: 'Job submitted and closed',
    onSuccess: onChanged,
  });
  // Download / share a saved bill straight from the job (so it stays tracked and
  // visible — never a disappearing document).
  const downloadBill = useMutation(
    (saleId: string, saleNo: string) => documentsService.download('sale-invoice', saleId, `bill-${saleNo}.pdf`),
    { successMessage: 'Bill downloaded' },
  );
  const shareBill = useMutation((saleId: string, saleNo: string) =>
    documentsService.share('sale-invoice', saleId, `bill-${saleNo}.pdf`),
  );
  const removeLineMut = useMutation(
    (saleId: string, lineId: string) => salesService.removeLine(saleId, lineId),
    { successMessage: 'Removed from bill', onSuccess: onChanged },
  );

  // Feedback QR — only fetched when the flow reaches the feedback stage.
  const qr = useApiResource(
    () => (nextAction === 'AWAIT_FEEDBACK' ? fieldService.feedbackQr(id) : Promise.resolve(null)),
    [id, nextAction, reloadKey],
  );

  if ((detail.loading && !detail.data) || (wf.loading && !wf.data)) return <LoadingState label="Loading job…" />;
  // Only hard-fail when we have nothing to show (initial load). A transient error
  // from a refresh after an action (e.g. creating a bill) keeps its last-good data,
  // so we keep rendering the page instead of blanking it to an error screen.
  if ((detail.error && !detail.data) || (wf.error && !wf.data)) return <ErrorState onRetry={() => { detail.reload(); wf.reload(); }} />;
  if (!detail.data || !wf.data) return <LoadingState label="Loading job…" />;

  const c = detail.data;
  const w = wf.data;
  // One live bill per job: hide superseded/cancelled drafts. The live bill is the
  // job's cart while it is a DRAFT (editable), or the finalized bill afterwards.
  const billList = (bills.data ?? []).filter((b) => b.status !== 'CANCELLED');
  const liveBill = billList[0] ?? null;
  const isDraftCart = liveBill?.status === 'DRAFT';
  // Parts used on this job = the spare-part lines across its bills.
  const partLines = billList.flatMap((b) =>
    b.lines.filter((l) => l.itemKind === 'SPARE_PART').map((l) => ({ ...l, saleNo: b.saleNo })),
  );
  const reachInfo = w.visit?.reachVerification;
  const reachDist = w.visit?.reachDistanceMeters;

  return (
    <DetailShell
      breadcrumbs={[{ label: 'My jobs', href: '/jobs' }, { label: c.complaintNo }]}
      title={c.complaintNo}
      subtitle={c.customer ? c.customer.fullName : undefined}
      backHref="/jobs"
      badges={
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={c.status} />
          <StatusBadge value={c.priority} kind="priority" />
          {c.slaBreached && <Badge tone="danger" dot>SLA breached</Badge>}
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 pb-8">
        {/* ---- The single next action ---- */}
        <Card className="flex flex-col gap-3 border-primary/20">
          <CardTitle className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-primary" aria-hidden /> What to do next
          </CardTitle>

          {nextAction === 'ACCEPT_JOB' && (
            <>
              <CardDescription>This job has been assigned to you. Accept it to begin, or reject it with a reason.</CardDescription>
              <div className="flex gap-2">
                <Button fullWidth size="lg" variant="success" leftIcon={CheckCircle2} loading={accept.loading} onClick={() => accept.run()}>
                  Accept job
                </Button>
                <Button fullWidth size="lg" variant="ghost" leftIcon={XCircle} onClick={() => setRejectOpen(true)}>
                  Reject
                </Button>
              </div>
            </>
          )}

          {nextAction === 'MARK_REACHED' && (
            <>
              <CardDescription>
                When you arrive at the customer location, mark that you&apos;ve reached. We record your location to verify arrival; if location is
                off, a manager can verify it.
              </CardDescription>
              <Button fullWidth size="lg" leftIcon={MapPin} loading={markReached.loading} onClick={() => markReached.run()}>
                I&apos;ve reached the customer
              </Button>
            </>
          )}

          {nextAction === 'START_WORK' && (
            <>
              <CardDescription>
                Arrival verified{reachDist != null ? ` (${Math.round(reachDist)} m from address)` : ''}. Start the work when ready.
              </CardDescription>
              <Textarea label="Notes before starting (optional)" value={startNote} onChange={(e) => setStartNote(e.target.value)} rows={2} />
              <Button fullWidth size="lg" leftIcon={PlayCircle} loading={startWork.loading} onClick={() => startWork.run()}>
                Start work
              </Button>
            </>
          )}

          {nextAction === 'AWAIT_REACH_OVERRIDE' && (
            <div className="flex items-start gap-3 rounded-md bg-warning-soft p-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning-ink" aria-hidden />
              <div className="min-w-0 text-sm">
                <p className="font-medium text-warning-ink">Arrival needs manager verification</p>
                <p className="text-ink-muted">
                  Your location couldn&apos;t confirm arrival
                  {reachInfo ? ` (${reachInfo.replace(/_/g, ' ').toLowerCase()}${reachDist != null ? `, ${Math.round(reachDist)} m` : ''})` : ''}. A
                  manager will verify your arrival, then you can start work.
                </p>
                <Button className="mt-2" size="sm" variant="ghost" leftIcon={Clock} onClick={onChanged}>
                  Check again
                </Button>
              </div>
            </div>
          )}

          {nextAction === 'COMPLETE_WORK' && (
            <>
              <CardDescription>Describe the work you did and add at least one photo as proof, then submit for the manager to verify.</CardDescription>
              <Textarea
                label="Work performed"
                value={workText}
                onChange={(e) => setWorkText(e.target.value)}
                placeholder="Describe the work carried out…"
                required
              />
              {wfVisitId && (
                <>
                  <EvidenceUploader
                    entityType="VISIT"
                    entityId={wfVisitId}
                    category="PHOTO"
                    asProof
                    captureGps
                    label="Add service photo (required)"
                    onUploaded={onChanged}
                  />
                  <EvidenceGallery entityType="VISIT" entityId={wfVisitId} reloadKey={reloadKey} />
                </>
              )}
              <p className="text-xs text-ink-subtle">A description and at least one photo are required — the server rejects an empty submission.</p>
              <Button
                fullWidth
                size="lg"
                variant="success"
                leftIcon={CheckCircle2}
                disabled={!workText}
                loading={completeWork.loading}
                onClick={() => completeWork.run()}
              >
                Complete &amp; submit
              </Button>
            </>
          )}

          {nextAction === 'AWAIT_ADMIN_APPROVAL' && (
            <WaitingNote
              tone="info"
              title="Submitted for verification"
              body="Your work has been submitted. A manager will verify it before the job moves to payment."
              onRefresh={onChanged}
            />
          )}

          {nextAction === 'AWAIT_PAYMENT' && (
            <WaitingNote
              tone="info"
              title="Approved — awaiting payment"
              body={`The manager approved your work.${w.payment ? ` Service charge ₹${w.payment.amount} (${w.payment.status.toLowerCase()}).` : ''} The job continues once payment is confirmed.`}
              onRefresh={onChanged}
            />
          )}

          {nextAction === 'AWAIT_FEEDBACK' && (
            <>
              <CardDescription>Payment confirmed. Ask the customer to scan this code and share their feedback.</CardDescription>
              {qr.loading ? (
                <LoadingState label="Preparing feedback code…" />
              ) : qr.data ? (
                <div className="flex flex-col items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr.data.qrDataUrl} alt="Customer feedback QR code" className="h-48 w-48 rounded-md bg-white p-2 shadow-neu-sm" />
                  <a href={qr.data.url} target="_blank" rel="noreferrer" className="break-all text-center text-xs text-primary underline">
                    {qr.data.url}
                  </a>
                  <p className="text-xs text-ink-subtle">The customer can scan the code or open the link. One submission per job.</p>
                </div>
              ) : (
                <EmptyState icon={QrCode} title="Feedback code unavailable" description="Try refreshing." />
              )}
              <Button fullWidth variant="ghost" leftIcon={Clock} onClick={onChanged}>
                I&apos;ve collected feedback — refresh
              </Button>
            </>
          )}

          {nextAction === 'FINAL_SUBMIT' && (
            <>
              <CardDescription>Everything is done — work verified, payment confirmed and customer feedback received. Submit to close the job.</CardDescription>
              <Button fullWidth size="lg" variant="success" leftIcon={Send} loading={finalSubmit.loading} onClick={() => finalSubmit.run()}>
                Final submit &amp; close job
              </Button>
            </>
          )}

          {(nextAction === 'DONE' || status === 'CLOSED') && (
            <div className="flex items-center gap-3 rounded-md bg-success-soft p-3">
              <ShieldCheck className="h-5 w-5 shrink-0 text-success-ink" aria-hidden />
              <p className="text-sm font-medium text-success-ink">This job is completed and closed. Nothing more to do.</p>
            </div>
          )}

          {nextAction === null && status !== 'CLOSED' && (
            <CardDescription>No action is required from you right now.</CardDescription>
          )}
        </Card>

        {/* ---- Progress timeline ---- */}
        <Card className="flex flex-col gap-3">
          <CardTitle>Job progress</CardTitle>
          <StepTimeline steps={w.steps} />
        </Card>

        {/* ---- Customer & service ---- */}
        <Card>
          <CardTitle className="mb-3">Customer &amp; service</CardTitle>
          <DescriptionList
            columns={1}
            items={[
              { label: 'Customer', value: c.customer?.fullName ?? '—' },
              { label: 'Phone', value: c.customer?.primaryPhone ?? '—' },
              { label: 'Branch', value: c.branch?.name ?? '—' },
              { label: 'Defect reported', value: c.defectReported ?? '—' },
              { label: 'SLA policy', value: c.slaPolicy?.name ?? '—' },
            ]}
          />
        </Card>

        {/* ---- The bill: a cart you build as you work. The PDF is produced only
                when you tap "Generate final bill" — never on every edit. ---- */}
        {(isActive || billList.length > 0) && (
          <RequirePermission anyOf={['sales:read', 'sales:write']}>
            <Card className="flex flex-col gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-primary" aria-hidden /> Bill
                </CardTitle>
                <CardDescription>
                  {!liveBill
                    ? 'Add the products or parts used on this job. You generate the final bill when the work is done.'
                    : isDraftCart
                      ? 'Build the bill as you work — add or remove items. Generate the final bill once the job is done.'
                      : 'The bill for this job. Download it or share it with the customer.'}
                </CardDescription>
              </div>

              {liveBill &&
                (() => {
                  const b = liveBill;
                  const hasService = Number(b.serviceChargeAmount ?? 0) > 0;
                  const itemCount = b.lines.length + (hasService ? 1 : 0);
                  return (
                    <div className="flex flex-col gap-2 rounded-md bg-surface-sunken px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{b.saleNo}</p>
                          <p className="text-xs text-ink-subtle">
                            {itemCount} item{itemCount === 1 ? '' : 's'}
                          </p>
                        </div>
                        <StatusBadge value={b.status} size="sm" />
                      </div>

                      {/* Breakdown: amounts before GST, then GST and total added
                          once, so the figures reconcile exactly. In a draft cart
                          each item can be removed. */}
                      <ul className="flex flex-col gap-1 border-t border-border-subtle pt-2 text-xs">
                        {b.lines.map((l) => {
                          const free = Number(l.lineTotal) <= 0;
                          return (
                            <li key={l.id} className="flex items-center justify-between gap-2">
                              <span className="min-w-0 truncate text-ink-subtle">
                                <span className="text-ink">{l.itemName}</span>
                                <span className="text-ink-subtle"> × {l.quantity}</span>
                              </span>
                              <span className="flex shrink-0 items-center gap-1">
                                {free ? (
                                  <span className="font-medium text-success">Free · warranty</span>
                                ) : (
                                  <span className="tabular-nums text-ink">₹{l.lineSubtotal}</span>
                                )}
                                {isDraftCart && (
                                  <RequirePermission anyOf={['sales:write']}>
                                    <button
                                      type="button"
                                      aria-label={`Remove ${l.itemName}`}
                                      disabled={removeLineMut.loading}
                                      onClick={() => removeLineMut.run(b.id, l.id)}
                                      className="focus-ring rounded p-0.5 text-danger transition hover:bg-danger-soft disabled:opacity-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                                    </button>
                                  </RequirePermission>
                                )}
                              </span>
                            </li>
                          );
                        })}
                        {hasService && (
                          <li className="flex items-start justify-between gap-2">
                            <span className="min-w-0 text-ink">{b.serviceChargeLabel ?? 'Service / labour charge'}</span>
                            <span className="shrink-0 tabular-nums text-ink">₹{b.serviceChargeTaxable ?? b.serviceChargeAmount}</span>
                          </li>
                        )}
                        {Number(b.taxTotal) > 0 && (
                          <>
                            <li className="flex items-center justify-between gap-2 text-ink-subtle">
                              <span>Subtotal</span>
                              <span className="tabular-nums">₹{b.subtotal}</span>
                            </li>
                            <li className="flex items-center justify-between gap-2 text-ink-subtle">
                              <span>GST</span>
                              <span className="tabular-nums">₹{b.taxTotal}</span>
                            </li>
                          </>
                        )}
                        <li className="mt-0.5 flex items-center justify-between gap-2 border-t border-border-subtle pt-1.5">
                          <span className="font-semibold text-ink">Total</span>
                          <span className="tabular-nums font-semibold text-ink">₹{b.grandTotal}</span>
                        </li>
                      </ul>

                      {/* Add more while the cart is open */}
                      {isDraftCart && isActive && (
                        <RequirePermission anyOf={['sales:write']}>
                          <Button fullWidth size="sm" variant="ghost" leftIcon={Plus} onClick={() => setQuoteOpen(true)}>
                            Add product or part
                          </Button>
                        </RequirePermission>
                      )}

                      <div className="flex gap-2">
                        <Button
                          fullWidth
                          size="sm"
                          variant="secondary"
                          leftIcon={Download}
                          loading={downloadBill.loading}
                          onClick={() => downloadBill.run(b.id, b.saleNo)}
                        >
                          {isDraftCart ? 'Generate final bill' : 'Download'}
                        </Button>
                        <Button
                          fullWidth
                          size="sm"
                          variant="ghost"
                          leftIcon={Share2}
                          loading={shareBill.loading}
                          onClick={() => shareBill.run(b.id, b.saleNo)}
                        >
                          Share
                        </Button>
                      </div>
                    </div>
                  );
                })()}

              {/* Start the bill when the job has none yet */}
              {!liveBill && isActive && (
                <RequirePermission anyOf={['sales:write']}>
                  <Button fullWidth variant="secondary" leftIcon={Plus} onClick={() => setQuoteOpen(true)}>
                    Add product or part
                  </Button>
                </RequirePermission>
              )}
            </Card>
          </RequirePermission>
        )}

        {/* ---- Parts used (display-only: the spare parts on the bill) ---- */}
        {(isActive || partLines.length > 0) && (
          <Card className="flex flex-col gap-3">
            <CardTitle>Parts used</CardTitle>
            {bills.loading && billList.length === 0 ? (
              <LoadingState label="Loading parts…" />
            ) : partLines.length === 0 ? (
              <EmptyState icon={Package} title="No parts used" description="Parts you add to the bill show here." />
            ) : (
              <ul className="flex flex-col gap-2">
                {partLines.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 rounded-md bg-surface-sunken px-3 py-2">
                    <span className="min-w-0 truncate text-sm text-ink">
                      {l.itemName} <span className="text-ink-subtle">× {l.quantity}</span>
                    </span>
                    {Number(l.lineTotal) > 0 ? (
                      <span className="text-sm font-medium text-ink tabular-nums">₹{l.lineSubtotal}</span>
                    ) : (
                      <Badge tone="info" size="sm">Warranty</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      {/* Reject modal */}
      <FormModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject this job"
        description="Give a reason so the coordinator can reassign it."
        onSubmit={(e) => {
          e.preventDefault();
          void reject.run();
        }}
        submitLabel="Reject job"
        submitting={reject.loading}
        submitDisabled={!rejectNote.trim()}
        error={reject.error}
        destructive
      >
        <Textarea label="Reason for rejection" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} required />
      </FormModal>

      {/* Add products/parts to the job's bill (the cart). The final PDF is
          generated from the Bill card, not here. */}
      <QuickSellModal
        open={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        customerId={c.customer?.id ?? null}
        customerLabel={c.customer?.fullName ?? null}
        complaintId={c.id}
        saleId={liveBill?.id ?? null}
        onAdded={onChanged}
      />
    </DetailShell>
  );
}
