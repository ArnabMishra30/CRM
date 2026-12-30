'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, AlertCircle, Info } from 'lucide-react';
import { Button, Input, PasswordInput } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { ApiError } from '@/lib/api-error';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm() {
  const { login, status, session } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get('next') || '/dashboard';
  const expired = params.get('reason') === 'expired';
  const passwordChanged = params.get('reason') === 'password-changed';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // If a session is already active (e.g. user hit /login directly), move on —
  // but a user who still owes a password reset goes to set it first.
  useEffect(() => {
    if (status === 'authenticated') {
      router.replace(session?.mustResetPwd ? '/change-password' : nextPath);
    }
  }, [status, session, router, nextPath]);

  const validate = () => {
    const errs: { email?: string; password?: string } = {};
    if (!email.trim()) errs.email = 'Email is required.';
    else if (!EMAIL_RE.test(email.trim())) errs.email = 'Enter a valid email address.';
    if (!password) errs.password = 'Password is required.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;
    setSubmitting(true);
    try {
      const session = await login(email.trim(), password);
      if (session.mustResetPwd) {
        // First login with an admin-set temporary password: the user must set
        // their own password before using the app.
        router.replace('/change-password');
        return;
      }
      router.replace(nextPath);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'VALIDATION_ERROR') {
          const fe = err.fieldErrors;
          setFieldErrors({ email: fe.email, password: fe.password });
          setFormError(Object.keys(fe).length ? null : err.message);
        } else {
          setFormError(err.message || 'Unable to sign in. Please try again.');
        }
      } else {
        setFormError('Unable to sign in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl bg-surface p-7 shadow-neu sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Sign in</h1>
        <p className="mt-1 text-base text-ink-muted">Welcome back. Enter your credentials to continue.</p>
      </div>

      {expired && !formError && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-md bg-info-soft px-3.5 py-3 text-sm text-info-ink"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>Your session expired. Please sign in again to continue.</span>
        </div>
      )}

      {passwordChanged && !formError && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-md bg-success-soft px-3.5 py-3 text-sm text-success-ink"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>Password changed. Please sign in with your new password.</span>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-md bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger-ink"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="username"
          leftIcon={Mail}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          required
          autoFocus
          disabled={submitting}
        />
        <PasswordInput
          label="Password"
          name="password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          required
          disabled={submitting}
        />
        <Button type="submit" size="lg" fullWidth loading={submitting} className="mt-2">
          Sign in
        </Button>
      </form>
    </div>
  );
}
