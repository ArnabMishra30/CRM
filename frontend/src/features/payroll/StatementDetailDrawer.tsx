'use client';

import { useState } from 'react';
import { Download, CheckCircle2, Wallet, Lock, RotateCcw } from 'lucide-react';
import { Drawer, Button, StatusBadge, LoadingState } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { payrollService, type PayrollStatement } from '@/services/payroll.service';
import { documentsService } from '@/services/documents.service';
import { EARNING_CATEGORY_LABELS, type EarningCategory } from '@/services/commission.service';
import { formatMoney, formatDate, humanizeEnum } from '@/lib/format';

interface Props {
  statementId: string | null;
  canProcess: boolean;
  onClose: () => void;
  onChanged: () => void;
}

const catLabel = (c: EarningCategory | null | undefined) => (c ? EARNING_CATEGORY_LABELS[c] ?? humanizeEnum(c) : 'Earning');
const dedLabel = (c: string) =>
  c === 'ADVANCE_RECOVERY' ? 'Advance recovery' : c === 'COMMISSION_CLAWBACK' ? 'Commission clawback' : humanizeEnum(c);

export function StatementDetailDrawer({ statementId, canProcess, onClose, onChanged }: Props) {
  const [version, setVersion] = useState(0);
  const res = useApiResource(() => (statementId ? payrollService.getStatement(statementId) : Promise.resolve(null)), [statementId, version]);
  const detail = res.data;
  const s: PayrollStatement | undefined = detail?.statement;

  const afterAction = () => { setVersion((v) => v + 1); onChanged(); };
  const act = useMutation(async (fn: () => Promise<unknown>) => fn(), { successMessage: 'Payroll updated', onSuccess: afterAction });
  const downloading = useMutation(async () => { if (statementId) await documentsService.preview('salary-slip', statementId); }, {});

  const footer = s ? (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button variant="ghost" leftIcon={Download} onClick={() => void downloading.run()} loading={downloading.loading}>Salary slip</Button>
      {canProcess && s.status === 'DRAFT' && (
        <Button variant="secondary" leftIcon={CheckCircle2} onClick={() => act.run(() => payrollService.approveStatement(s.id))}>Approve</Button>
      )}
      {canProcess && s.status === 'APPROVED' && (
        <Button leftIcon={Wallet} onClick={() => act.run(() => payrollService.payStatement(s.id, {}))}>Mark paid</Button>
      )}
      {canProcess && s.status === 'PAID' && (
        <Button leftIcon={Lock} onClick={() => act.run(() => payrollService.lockStatement(s.id))}>Lock</Button>
      )}
      {canProcess && (s.status === 'APPROVED' || s.status === 'PAID') && (
        <Button variant="ghost" leftIcon={RotateCcw} onClick={() => act.run(() => payrollService.reopenStatement(s.id, {}))}>Reopen</Button>
      )}
    </div>
  ) : null;

  return (
    <Drawer open={Boolean(statementId)} onClose={onClose} title={s ? `Statement ${s.statementNo}` : 'Statement'} footer={footer}>
      {res.loading || !detail || !s ? (
        <LoadingState />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <StatusBadge value={s.status} />
            {s.paymentReference ? <span className="text-xs text-ink-subtle">Ref: {s.paymentReference}</span> : null}
          </div>

          <section>
            <p className="mb-2 text-sm font-semibold text-ink">Earnings</p>
            <div className="flex flex-col gap-1 rounded-xl bg-surface-sunken p-3">
              <Row label="Fixed salary" value={formatMoney(s.fixedSalary)} />
              {(detail.breakdown.earnings ?? []).map((e) => (
                <Row key={e.id} label={catLabel(e.category)} sub={e.earnedAt ? formatDate(e.earnedAt) : undefined} value={formatMoney(e.amount)} />
              ))}
              <Row strong label="Gross" value={formatMoney(s.grossAmount)} />
            </div>
          </section>

          <section>
            <p className="mb-2 text-sm font-semibold text-ink">Deductions</p>
            {(detail.breakdown.deductions ?? []).length === 0 ? (
              <p className="rounded-xl bg-surface-sunken p-3 text-sm text-ink-subtle">No deductions.</p>
            ) : (
              <div className="flex flex-col gap-1 rounded-xl bg-surface-sunken p-3">
                {detail.breakdown.deductions.map((d) => (
                  <Row key={d.id} label={dedLabel(d.category)} value={`- ${formatMoney(d.amount)}`} />
                ))}
                <Row strong label="Total deductions" value={`- ${formatMoney(s.deductionTotal)}`} />
              </div>
            )}
          </section>

          <div className="flex items-center justify-between rounded-xl bg-primary-soft px-4 py-3">
            <span className="text-sm font-semibold text-ink">Net payable</span>
            <span className="text-lg font-bold text-ink">{formatMoney(s.netAmount)}</span>
          </div>

          {s.status === 'LOCKED' ? (
            <p className="flex items-center gap-1 text-xs text-ink-subtle"><Lock className="h-3 w-3" /> Locked {s.lockedAt ? `on ${formatDate(s.lockedAt)}` : ''} — figures are final.</p>
          ) : (
            <p className="text-xs text-ink-subtle">Not locked yet — figures may change until locked.</p>
          )}
        </div>
      )}
    </Drawer>
  );
}

function Row({ label, sub, value, strong }: { label: string; sub?: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between py-1 ${strong ? 'mt-1 border-t border-line pt-2 font-semibold text-ink' : 'text-ink-muted'}`}>
      <span className="text-sm">
        {label}
        {sub ? <span className="ml-2 text-xs text-ink-subtle">{sub}</span> : null}
      </span>
      <span className={`text-sm ${strong ? 'text-ink' : 'text-ink'}`}>{value}</span>
    </div>
  );
}
