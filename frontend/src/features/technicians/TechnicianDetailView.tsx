'use client';

import { useState } from 'react';
import { Plus, Trash2, CalendarPlus, Signal } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { DetailShell } from '@/components/layout/DetailShell';
import { DescriptionList } from '@/components/common/DescriptionList';
import { UnavailableNotice } from '@/components/common/UnavailableNotice';
import { FormModal } from '@/components/forms/FormModal';
import {
  Card,
  CardTitle,
  Button,
  Select,
  Input,
  Textarea,
  StatusBadge,
  Badge,
  LoadingState,
  ErrorState,
  EmptyState,
  ConfirmationDialog,
  type TabItem,
} from '@/components/ui';
import { techniciansService, type TechnicianSkill } from '@/services/technicians.service';
import { formatDate, formatDateTime, humanizeEnum } from '@/lib/format';

const SIGNAL_TYPE_OPTIONS = [
  { value: 'DELAY', label: 'Delay' },
  { value: 'REJECT', label: 'Rejection' },
  { value: 'REOPEN', label: 'Reopen' },
  { value: 'BEHAVIOR_COMPLAINT', label: 'Behaviour complaint' },
  { value: 'QUALITY', label: 'Quality issue' },
];
const SIGNAL_TONE: Record<string, 'danger' | 'warning' | 'info'> = {
  DELAY: 'warning',
  REJECT: 'danger',
  REOPEN: 'danger',
  BEHAVIOR_COMPLAINT: 'danger',
  QUALITY: 'warning',
};

const LEVEL_OPTIONS = [
  { value: 'TRAINEE', label: 'Trainee' },
  { value: 'STANDARD', label: 'Standard' },
  { value: 'EXPERT', label: 'Expert' },
];
const ATTENDANCE_STATUS = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'LEAVE', label: 'Leave' },
  { value: 'HALF_DAY', label: 'Half day' },
];

const TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'skills', label: 'Skills' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'signals', label: 'Signals' },
  { value: 'jobs', label: 'Assigned jobs' },
];

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function TechnicianDetailView({ id }: { id: string }) {
  const { can } = useAuth();
  const [tab, setTab] = useState('overview');
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  const detail = useApiResource(() => techniciansService.get(id), [id, reloadKey]);
  const skillCatalog = useApiResource(() => techniciansService.skills(), []);

  // attendance range
  const [from, setFrom] = useState(isoDaysAgo(30));
  const [to, setTo] = useState(isoDaysAgo(0));
  const attendance = useApiResource(
    () => techniciansService.listAttendance(id, { from, to }),
    [id, from, to, reloadKey],
  );

  // performance signal history (real list endpoint)
  const signalsList = useApiResource(
    () => techniciansService.listSignals(id, { pageSize: 50 }),
    [id, reloadKey],
  );

  // modals
  const [addingSkill, setAddingSkill] = useState(false);
  const [markingAtt, setMarkingAtt] = useState(false);
  const [removeSkill, setRemoveSkill] = useState<TechnicianSkill | null>(null);

  // skill form
  const [skillId, setSkillId] = useState('');
  const [level, setLevel] = useState('STANDARD');
  const assignSkill = useMutation(() => techniciansService.assignSkill(id, { skillId, level }), {
    successMessage: 'Skill added',
    onSuccess: () => {
      setAddingSkill(false);
      setSkillId('');
      reload();
    },
  });

  // attendance form
  const [attDate, setAttDate] = useState(isoDaysAgo(0));
  const [attStatus, setAttStatus] = useState('PRESENT');
  const [attNote, setAttNote] = useState('');
  const markAttendance = useMutation(
    () => techniciansService.markAttendance(id, { date: attDate, status: attStatus, note: attNote || undefined }),
    {
      successMessage: 'Attendance recorded',
      onSuccess: () => {
        setMarkingAtt(false);
        setAttNote('');
        reload();
      },
    },
  );

  // signal form
  const [signalType, setSignalType] = useState('');
  const [signalNote, setSignalNote] = useState('');
  const recordSignal = useMutation(
    () => techniciansService.recordSignal(id, { type: signalType, note: signalNote || undefined }),
    {
      successMessage: 'Signal recorded',
      onSuccess: () => {
        setSignalType('');
        setSignalNote('');
        reload();
      },
    },
  );

  const removeSkillMut = useMutation((sid: string) => techniciansService.removeSkill(id, sid), {
    successMessage: 'Skill removed',
    onSuccess: () => {
      setRemoveSkill(null);
      reload();
    },
  });

  if (detail.loading && !detail.data) return <LoadingState label="Loading technician…" />;
  if (detail.error || !detail.data) return <ErrorState onRetry={detail.reload} />;

  const t = detail.data;
  const skills = t.technicianSkills ?? t.skills ?? [];

  return (
    <DetailShell
      breadcrumbs={[{ label: 'Technicians', href: '/technicians' }, { label: t.user?.fullName ?? t.code ?? 'Technician' }]}
      title={t.user?.fullName ?? t.code ?? 'Technician'}
      subtitle={t.code ?? undefined}
      backHref="/technicians"
      badges={
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={t.standing} />
          <StatusBadge value={t.status} />
        </div>
      }
      tabs={TABS}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' && (
        <Card>
          <CardTitle className="mb-4">Technician profile</CardTitle>
          <DescriptionList
            items={[
              { label: 'Full name', value: t.user?.fullName ?? '—' },
              { label: 'Technician code', value: t.code ?? '—' },
              { label: 'Email', value: t.user?.email ?? '—' },
              { label: 'Phone', value: t.user?.phone ?? '—' },
              { label: 'Branch', value: t.branch?.name ?? '—' },
              { label: 'Standing', value: <StatusBadge value={t.standing} /> },
              { label: 'Status', value: <StatusBadge value={t.status} /> },
            ]}
          />
        </Card>
      )}

      {tab === 'skills' && (
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3">
            <CardTitle>Skills</CardTitle>
            {can('technician:manage') && (
              <Button size="sm" leftIcon={Plus} onClick={() => setAddingSkill(true)}>
                Add skill
              </Button>
            )}
          </div>
          {skills.length === 0 ? (
            <EmptyState title="No skills recorded" description="Add skills to reflect this technician's capabilities." />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {skills.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <span className="font-medium text-ink">{s.skill?.name ?? s.skillId}</span>
                    {s.skill?.code && <span className="ml-2 text-xs text-ink-subtle">{s.skill.code}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    {s.level && <Badge tone="info">{humanizeEnum(s.level)}</Badge>}
                    {can('technician:manage') && (
                      <Button size="sm" variant="ghost" leftIcon={Trash2} onClick={() => setRemoveSkill(s)}>
                        Remove
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'attendance' && (
        <Card>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} containerClassName="w-full sm:w-40" />
              <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} containerClassName="w-full sm:w-40" />
            </div>
            {can('technician:write') && (
              <Button size="sm" leftIcon={CalendarPlus} onClick={() => setMarkingAtt(true)}>
                Mark attendance
              </Button>
            )}
          </div>
          {attendance.loading && !attendance.data ? (
            <LoadingState label="Loading attendance…" />
          ) : attendance.error ? (
            <ErrorState onRetry={attendance.reload} />
          ) : (attendance.data ?? []).length === 0 ? (
            <EmptyState title="No attendance in this range" />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {(attendance.data ?? []).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <span className="font-medium text-ink">{formatDate(a.date)}</span>
                    {a.note && <p className="text-xs text-ink-subtle">{a.note}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {(a.checkInAt || a.checkOutAt) && (
                      <span className="hidden text-xs text-ink-subtle sm:inline">
                        {a.checkInAt ? formatDateTime(a.checkInAt) : '—'} → {a.checkOutAt ? formatDateTime(a.checkOutAt) : '—'}
                      </span>
                    )}
                    <StatusBadge value={a.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'signals' && (
        <div className="flex flex-col gap-4">
          {can('technician:manage') ? (
            <Card>
              <CardTitle className="mb-4">Record a performance signal</CardTitle>
              <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (signalType.trim()) void recordSignal.run();
                }}
              >
                <Select
                  label="Signal type"
                  required
                  options={SIGNAL_TYPE_OPTIONS}
                  placeholder="Select a signal type"
                  value={signalType}
                  onChange={(e) => setSignalType(e.target.value)}
                  error={recordSignal.error?.fieldErrors?.type}
                />
                <Textarea label="Note" value={signalNote} onChange={(e) => setSignalNote(e.target.value)} />
                <div className="flex justify-end">
                  <Button type="submit" leftIcon={Signal} loading={recordSignal.loading} disabled={!signalType.trim()}>
                    Record signal
                  </Button>
                </div>
              </form>
            </Card>
          ) : (
            <UnavailableNotice title="Signals are restricted" description="Recording performance signals requires the technician:manage permission." />
          )}

          <Card>
            <CardTitle className="mb-4">Signal history</CardTitle>
            {signalsList.loading && !signalsList.data ? (
              <LoadingState label="Loading signals…" />
            ) : signalsList.error ? (
              <ErrorState onRetry={signalsList.reload} />
            ) : (signalsList.data?.rows ?? []).length === 0 ? (
              <EmptyState
                title="No performance signals"
                description="This technician has a clean record over the retained window."
              />
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {(signalsList.data?.rows ?? []).map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge tone={SIGNAL_TONE[s.type] ?? 'info'}>{humanizeEnum(s.type)}</Badge>
                        <span className="text-xs text-ink-subtle">weight {s.weight}</span>
                      </div>
                      {s.note && <p className="mt-1 text-sm text-ink-muted">{s.note}</p>}
                      {s.complaintId && (
                        <p className="mt-0.5 text-xs text-ink-subtle">Complaint: <span className="font-mono">{s.complaintId}</span></p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs text-ink-subtle">{formatDate(s.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-ink-subtle">
              Standing is recomputed from recent weighted signals; it is not edited directly.
            </p>
          </Card>
        </div>
      )}

      {tab === 'jobs' && (
        <UnavailableNotice
          title="Per-technician job history isn't queryable here"
          description="A technician's assigned complaints are resolved by access scope, not by a manager-facing filter: the technician sees their own jobs in the Field Service workspace (SELF-scoped). The complaints list has no technicianId filter, so showing a per-technician history here would require fabricating it."
          detail="Would need a technicianId filter on GET /complaints (or GET /technicians/:id/complaints)."
        />
      )}

      {/* Add skill modal */}
      <FormModal
        open={addingSkill}
        onClose={() => setAddingSkill(false)}
        title="Add skill"
        onSubmit={(e) => {
          e.preventDefault();
          if (skillId) void assignSkill.run();
        }}
        submitLabel="Add skill"
        submitting={assignSkill.loading}
        error={assignSkill.error}
      >
        <Select
          label="Skill"
          required
          placeholder={skillCatalog.loading ? 'Loading skills…' : 'Select a skill'}
          options={(skillCatalog.data ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
          value={skillId}
          onChange={(e) => setSkillId(e.target.value)}
          disabled={skillCatalog.loading}
          error={assignSkill.error?.fieldErrors?.skillId}
        />
        <Select label="Level" options={LEVEL_OPTIONS} value={level} onChange={(e) => setLevel(e.target.value)} />
      </FormModal>

      {/* Mark attendance modal */}
      <FormModal
        open={markingAtt}
        onClose={() => setMarkingAtt(false)}
        title="Mark attendance"
        onSubmit={(e) => {
          e.preventDefault();
          void markAttendance.run();
        }}
        submitLabel="Save"
        submitting={markAttendance.loading}
        error={markAttendance.error}
      >
        <Input label="Date" type="date" required value={attDate} onChange={(e) => setAttDate(e.target.value)} error={markAttendance.error?.fieldErrors?.date} />
        <Select label="Status" options={ATTENDANCE_STATUS} value={attStatus} onChange={(e) => setAttStatus(e.target.value)} />
        <Textarea label="Note (optional)" value={attNote} onChange={(e) => setAttNote(e.target.value)} />
      </FormModal>

      <ConfirmationDialog
        open={removeSkill !== null}
        onClose={() => setRemoveSkill(null)}
        onConfirm={async () => {
          if (removeSkill) await removeSkillMut.run(removeSkill.skillId);
        }}
        title="Remove skill"
        description={removeSkill ? `Remove “${removeSkill.skill?.name ?? removeSkill.skillId}” from this technician?` : undefined}
        confirmLabel="Remove"
        destructive
      />
    </DetailShell>
  );
}
