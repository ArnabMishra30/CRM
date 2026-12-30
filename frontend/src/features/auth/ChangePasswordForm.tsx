'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Info } from 'lucide-react';
import { Card, CardTitle, CardDescription, PasswordInput, Button } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/lib/api-error';

export function ChangePasswordForm() {
  const router = useRouter();
  const { session, logout } = useAuth();
  const firstLogin = Boolean(session?.mustResetPwd);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (newPassword !== confirm) {
      setFieldErrors({ confirm: 'Passwords do not match.' });
      return;
    }

    setSubmitting(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      // The backend revoked all sessions; sign out locally and send the user to
      // log in again with the new password.
      await logout().catch(() => {});
      router.replace('/login?reason=password-changed');
    } catch (err) {
      if (err instanceof ApiError) {
        const fe = err.fieldErrors ?? {};
        if (Object.keys(fe).length) setFieldErrors(fe);
        else setFormError(err.message || 'Unable to change password.');
      } else {
        setFormError('Unable to change password. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center">
      <Card className="flex flex-col gap-5 p-7">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
            <ShieldCheck className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <CardTitle>{firstLogin ? 'Set your password' : 'Change password'}</CardTitle>
            <CardDescription>
              {firstLogin
                ? 'Your account was created with a temporary password. Choose your own password to continue.'
                : 'Update the password you use to sign in.'}
            </CardDescription>
          </div>
        </div>

        {firstLogin && (
          <div role="status" className="flex items-start gap-2.5 rounded-md bg-info-soft px-3.5 py-3 text-sm text-info-ink">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>Enter the temporary password you were given, then set a new one.</span>
          </div>
        )}

        {formError && (
          <div role="alert" className="rounded-md bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger-ink">
            {formError}
          </div>
        )}

        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <PasswordInput
            label={firstLogin ? 'Temporary password' : 'Current password'}
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            error={fieldErrors.currentPassword}
          />
          <PasswordInput
            label="New password"
            required
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            error={fieldErrors.newPassword}
            hint="Use an uppercase and lowercase letter and a digit, at least the configured minimum length."
          />
          <PasswordInput
            label="Confirm new password"
            required
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={fieldErrors.confirm}
          />
          <Button type="submit" loading={submitting} disabled={!currentPassword || !newPassword || !confirm} className="mt-1">
            {firstLogin ? 'Set password & continue' : 'Change password'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
