'use client';

import { useId } from 'react';
import { AlertCircle } from 'lucide-react';
import { Dialog, Button, type DialogSize } from '@/components/ui';
import type { ApiError } from '@/lib/api-error';

export interface FormModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  onSubmit: (e: React.FormEvent) => void;
  submitLabel?: string;
  cancelLabel?: string;
  submitting?: boolean;
  /** Disable the submit button (e.g. a required field is still empty). */
  submitDisabled?: boolean;
  /** A non-field error (field errors should render on the fields themselves). */
  error?: ApiError | null;
  size?: DialogSize;
  destructive?: boolean;
  children: React.ReactNode;
}

/** A Dialog wrapping a form, with a standard footer and a top-level error banner. */
export function FormModal({
  open,
  onClose,
  title,
  description,
  onSubmit,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  submitting,
  submitDisabled,
  error,
  size = 'md',
  destructive,
  children,
}: FormModalProps) {
  const formId = useId();
  // Show a banner for any error whose field messages aren't rendered inline, so
  // a validation problem is never silent. Auth errors are handled elsewhere.
  const fieldMsgs = error ? Object.values(error.fieldErrors) : [];
  const showBanner = Boolean(error) && !error!.isAuthError;
  const bannerText = error ? (fieldMsgs.length ? fieldMsgs.join(' · ') : error.message) : '';
  return (
    <Dialog
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title={title}
      description={description}
      size={size}
      closeOnBackdrop={!submitting}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting} type="button">
            {cancelLabel}
          </Button>
          <Button type="submit" form={formId} loading={submitting} disabled={submitDisabled} variant={destructive ? 'danger' : 'primary'}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {showBanner && (
          <div role="alert" className="flex items-start gap-2.5 rounded-md bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger-ink">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{bannerText}</span>
          </div>
        )}
        {children}
      </form>
    </Dialog>
  );
}
