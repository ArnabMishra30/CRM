'use client';

import { useExperience } from '@/components/layout/ShellContext';
import { ManagementDashboard } from '@/features/dashboard/management/ManagementDashboard';
import { SupportDashboard } from '@/features/dashboard/support/SupportDashboard';
import { TechnicianDashboard } from '@/features/dashboard/technician/TechnicianDashboard';

/** Routes to the dashboard for the active experience (set in the shell). */
export default function DashboardPage() {
  const { experience } = useExperience();
  if (experience === 'management') return <ManagementDashboard />;
  if (experience === 'technician') return <TechnicianDashboard />;
  return <SupportDashboard />;
}
