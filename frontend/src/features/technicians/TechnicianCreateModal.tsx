'use client';

import { useEffect, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, PasswordInput, Select, Switch, Button, useToast } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { useBranchOptions } from '@/features/shared/useBranchOptions';
import { techniciansService, type Technician } from '@/services/technicians.service';
import { rbacService } from '@/services/rbac.service';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'LOCKED', label: 'Locked' },
  { value: 'PENDING', label: 'Pending' },
];

/** Build a strong, easy-to-read temporary password (upper + lower + digit). */
function generatePassword(): string {
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const all = lower + upper + digits;
  const pick = (set: string) => set[Math.floor(Math.random() * set.length)];
  let out = pick(upper) + pick(lower) + pick(digits);
  for (let i = 0; i < 7; i += 1) out += pick(all);
  return `Svc@${out}`;
}

export function TechnicianCreateModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (t: Technician) => void;
}) {
  const { options: branchOptions, hasGlobalScope } = useBranchOptions();
  const toast = useToast();
  // Creating a login account requires user-management permission. Without it,
  // only the "link an existing user account" path is offered.
  const canCreateLogin = useAuth().can('rbac:manage');

  // Onboarding mode: create a brand-new login, or link an existing user account.
  const [createLogin, setCreateLogin] = useState(canCreateLogin);

  // New-login fields
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [tempPassword, setTempPassword] = useState('');

  // Link-existing field
  const [userId, setUserId] = useState('');

  // Shared technician-profile fields
  const [code, setCode] = useState('');
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState('ACTIVE');

  useEffect(() => {
    if (!open) return;
    setCreateLogin(canCreateLogin);
    setEmail('');
    setFullName('');
    setPhone('');
    setTempPassword('');
    setUserId('');
    setCode('');
    setBranchId(branchOptions.length === 1 ? branchOptions[0].value : '');
    setStatus('ACTIVE');
  }, [open, branchOptions, canCreateLogin]);

  const save = useMutation(
    async () => {
      const branch = branchId.trim() || undefined;
      let linkUserId = userId.trim();

      if (createLogin) {
        // 1) Create the login account with the Technician role + SELF data scope
        //    (so "My Jobs" shows only their own assignments), forcing a password
        //    change on first login.
        const created = await rbacService.createUser({
          email: email.trim(),
          fullName: fullName.trim(),
          phone: phone.trim() || undefined,
          temporaryPassword: tempPassword,
          roleKeys: ['technician'],
          homeBranchId: branch,
          mustResetPwd: true,
          scopes: [{ scopeType: 'SELF' }],
        });
        linkUserId = created.id;
      }

      // 2) Attach the technician profile to that user account.
      return techniciansService.create({
        userId: linkUserId,
        code: code.trim() || undefined,
        branchId: branch,
        status,
      });
    },
    {
      onSuccess: (t) => {
        if (createLogin) {
          toast.success(
            'Technician login created',
            `${email.trim()} can sign in now with the temporary password — they'll be asked to change it on first login.`,
          );
        } else {
          toast.success('Technician added');
        }
        onSaved(t);
        onClose();
      },
    },
  );

  const err = save.error;
  const fe = (name: string) => err?.fieldErrors?.[name];

  const canSubmit = createLogin
    ? email.trim() !== '' && fullName.trim() !== '' && tempPassword !== ''
    : userId.trim() !== '';

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Add technician"
      description={
        createLogin
          ? 'Create a login account and register the technician in one step.'
          : 'Register a technician against an existing user account.'
      }
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) void save.run();
      }}
      submitLabel="Add technician"
      submitting={save.loading}
      error={err}
    >
      {canCreateLogin && (
        <Switch
          label="Create a new login account"
          hint="On: create the technician's email + temporary password here. Off: link an existing user account id."
          checked={createLogin}
          onCheckedChange={setCreateLogin}
        />
      )}

      {createLogin ? (
        <>
          <Input
            label="Full name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            error={fe('fullName')}
            placeholder="e.g. Rahul Sharma"
          />
          <Input
            label="Login email"
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fe('email')}
            placeholder="technician@yourcompany.com"
            hint="The technician signs in with this email on the same login page."
          />
          <Input
            label="Phone (optional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={fe('phone')}
          />
          <div className="flex flex-col gap-1.5">
            <PasswordInput
              label="Temporary password"
              required
              value={tempPassword}
              onChange={(e) => setTempPassword(e.target.value)}
              error={fe('temporaryPassword')}
              hint="Needs an uppercase and lowercase letter and a digit (and the configured minimum length). The technician must change it on first login."
            />
            <div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setTempPassword(generatePassword())}>
                Generate strong password
              </Button>
            </div>
          </div>
        </>
      ) : (
        <Input
          label="User ID"
          required
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          error={fe('userId')}
          hint="The existing user account id to link as a technician."
        />
      )}

      <Input label="Technician code" value={code} onChange={(e) => setCode(e.target.value)} error={fe('code')} />
      {branchOptions.length > 0 ? (
        <Select
          label="Branch"
          options={branchOptions}
          placeholder="Select branch"
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
          error={fe('branchId')}
          hint="From your assigned branch scope."
        />
      ) : (
        <Input
          label="Branch ID"
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
          error={fe('branchId')}
          hint={hasGlobalScope ? 'Global scope: enter the target branch id (no branch directory endpoint is exposed).' : 'Enter the branch id this technician belongs to.'}
        />
      )}
      <Select label="Status" options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} error={fe('status')} />
    </FormModal>
  );
}
