'use client';

import { useEffect, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Select, DatePicker } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { hrService, type Employee } from '@/services/hr.service';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'TRANSFERRED', label: 'Transferred' },
  { value: 'INACTIVE', label: 'Inactive' },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (employee: Employee) => void;
  /** Present → edit mode. */
  employee?: Employee;
}

export function EmployeeFormModal({ open, onClose, onSaved, employee }: Props) {
  const isEdit = Boolean(employee);
  const [fullName, setFullName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [dateOfJoining, setDateOfJoining] = useState('');
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState('ACTIVE');

  useEffect(() => {
    if (!open) return;
    setFullName(employee?.fullName ?? '');
    setEmployeeCode(employee?.employeeCode ?? '');
    setDesignation(employee?.designation ?? '');
    setDepartment(employee?.department ?? '');
    setDateOfJoining(employee?.dateOfJoining ? employee.dateOfJoining.slice(0, 10) : '');
    setBranchId(employee?.branchId ?? '');
    setStatus(employee?.status ?? 'ACTIVE');
  }, [open, employee]);

  const save = useMutation(
    async () => {
      const body: Record<string, unknown> = { fullName, status };
      if (employeeCode) body.employeeCode = employeeCode;
      if (designation) body.designation = designation;
      if (department) body.department = department;
      if (dateOfJoining) body.dateOfJoining = dateOfJoining;
      if (branchId) body.branchId = branchId;
      return isEdit && employee ? hrService.updateEmployee(employee.id, body) : hrService.createEmployee(body);
    },
    {
      successMessage: isEdit ? 'Employee updated' : 'Employee added',
      onSuccess: (e) => {
        onSaved(e);
        onClose();
      },
    },
  );

  const err = save.error;
  const fe = (name: string) => err?.fieldErrors?.[name];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit employee' : 'Add employee'}
      onSubmit={(e) => {
        e.preventDefault();
        void save.run();
      }}
      submitLabel={isEdit ? 'Save changes' : 'Add employee'}
      submitting={save.loading}
      error={err}
    >
      <Input label="Full name" required value={fullName} onChange={(e) => setFullName(e.target.value)} error={fe('fullName')} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Employee code" value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} error={fe('employeeCode')} />
        <Select label="Status" options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} error={fe('status')} />
        <Input label="Designation" value={designation} onChange={(e) => setDesignation(e.target.value)} error={fe('designation')} />
        <Input label="Department" value={department} onChange={(e) => setDepartment(e.target.value)} error={fe('department')} />
        <DatePicker label="Date of joining" value={dateOfJoining} onChange={(e) => setDateOfJoining(e.target.value)} error={fe('dateOfJoining')} />
        <Input label="Branch ID" value={branchId} onChange={(e) => setBranchId(e.target.value)} error={fe('branchId')} hint="No branch directory endpoint is exposed." />
      </div>
    </FormModal>
  );
}
