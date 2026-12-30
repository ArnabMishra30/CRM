'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Star, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { fieldService } from '@/services/fieldservice.service';

type Phase = 'loading' | 'form' | 'done' | 'already' | 'error';

const EXPERIENCES = ['EXCELLENT', 'GOOD', 'AVERAGE', 'POOR'] as const;

export default function FeedbackPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token as string;

  const [phase, setPhase] = useState<Phase>('loading');
  const [reference, setReference] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [experience, setExperience] = useState<string>('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fieldService
      .publicGetFeedback(token)
      .then((res) => {
        if (!active) return;
        setReference(res.reference);
        setPhase(res.submitted ? 'already' : 'form');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err?.message || 'This feedback link is not valid.');
        setPhase('error');
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function submit() {
    if (rating < 1) return;
    setSubmitting(true);
    try {
      await fieldService.publicSubmitFeedback(token, { rating, experience: experience || undefined, comment: comment || undefined });
      setPhase('done');
    } catch (err: unknown) {
      const e = err as { message?: string };
      setErrorMsg(e?.message || 'Could not submit your feedback. Please try again.');
      setPhase('error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-neu sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-neu-sm">
            <Star className="h-6 w-6" aria-hidden />
          </div>
          <h1 className="text-xl font-semibold text-ink">Service feedback</h1>
          {reference && <p className="mt-1 text-sm text-ink-subtle">Job reference · {reference}</p>}
        </div>

        {phase === 'loading' && (
          <div className="flex items-center justify-center gap-2 py-8 text-ink-subtle">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Loading…
          </div>
        )}

        {phase === 'error' && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <AlertTriangle className="h-10 w-10 text-warning" aria-hidden />
            <p className="text-ink">{errorMsg}</p>
          </div>
        )}

        {phase === 'already' && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <CheckCircle2 className="h-10 w-10 text-success" aria-hidden />
            <p className="text-ink">Feedback has already been submitted for this job. Thank you!</p>
          </div>
        )}

        {phase === 'done' && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <CheckCircle2 className="h-10 w-10 text-success" aria-hidden />
            <p className="text-lg font-medium text-ink">Thank you for your feedback!</p>
            <p className="text-sm text-ink-subtle">Your response has been recorded.</p>
          </div>
        )}

        {phase === 'form' && (
          <div className="space-y-6">
            <div>
              <label className="mb-2 block text-center text-sm font-medium text-ink">How was your service?</label>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} star${n > 1 ? 's' : ''}`}
                    onClick={() => setRating(n)}
                    onMouseEnter={() => setHover(n)}
                    onMouseLeave={() => setHover(0)}
                    className="rounded-full p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-9 w-9 ${(hover || rating) >= n ? 'fill-warning text-warning' : 'text-ink-subtle/40'}`}
                      aria-hidden
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-sm font-medium text-ink">Overall experience</span>
              <div className="flex flex-wrap gap-2">
                {EXPERIENCES.map((x) => (
                  <button
                    key={x}
                    type="button"
                    onClick={() => setExperience(experience === x ? '' : x)}
                    className={`rounded-full px-3 py-1.5 text-sm shadow-neu-sm transition ${
                      experience === x ? 'bg-primary text-white' : 'bg-surface text-ink-subtle hover:text-ink'
                    }`}
                  >
                    {x.charAt(0) + x.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="cmt" className="mb-2 block text-sm font-medium text-ink">
                Anything to add? <span className="text-ink-subtle">(optional)</span>
              </label>
              <textarea
                id="cmt"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="Tell us about your experience…"
                className="w-full rounded-xl bg-surface-sunken px-3 py-2 text-sm text-ink shadow-neu-inset focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <button
              type="button"
              onClick={submit}
              disabled={rating < 1 || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-neu transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              Submit feedback
            </button>
            <p className="text-center text-xs text-ink-subtle">Your feedback is private and helps us improve.</p>
          </div>
        )}
      </div>
    </main>
  );
}
