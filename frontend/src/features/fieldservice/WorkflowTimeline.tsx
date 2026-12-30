'use client';

import { CheckCircle2, CircleDot } from 'lucide-react';
import type { WorkflowStep } from '@/services/fieldservice.service';
import { formatDateTime } from '@/lib/format';

/**
 * Vertical progress timeline for the guided field-service workflow.
 * The first step without a timestamp is rendered as the "current" step.
 * Shared by the technician job screen and the admin complaint detail.
 */
export function StepTimeline({ steps }: { steps: WorkflowStep[] }) {
  const currentIndex = steps.findIndex((s) => !s.at);
  return (
    <ol className="flex flex-col">
      {steps.map((step, i) => {
        const done = Boolean(step.at);
        const current = !done && i === currentIndex;
        const last = i === steps.length - 1;
        return (
          <li key={step.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              {done ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden />
              ) : current ? (
                <CircleDot className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              ) : (
                <div className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-border" aria-hidden />
              )}
              {!last && <div className={`w-0.5 flex-1 ${done ? 'bg-success/40' : 'bg-border'}`} aria-hidden />}
            </div>
            <div className={`min-w-0 ${last ? '' : 'pb-4'}`}>
              <p className={`text-sm font-medium ${done ? 'text-ink' : current ? 'text-primary' : 'text-ink-subtle'}`}>
                {step.label}
              </p>
              {step.at ? (
                <p className="text-xs text-ink-subtle">{formatDateTime(step.at)}</p>
              ) : current ? (
                <p className="text-xs text-primary/80">In progress</p>
              ) : null}
              {step.info && <p className="text-xs text-ink-muted">{step.info}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default StepTimeline;
