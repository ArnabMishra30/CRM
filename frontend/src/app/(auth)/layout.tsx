import { ShieldCheck, Clock, PackageSearch } from 'lucide-react';
import { Brand } from '@/components/layout/Brand';

/** Split auth layout: a brand panel on desktop, the form on the right. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-bg">
      {/* Brand / value panel — desktop only */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-surface p-12 shadow-neu lg:flex xl:w-[55%]">
        <Brand />
        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-ink">
            Run your service operations with clarity.
          </h2>
          <p className="mt-4 text-base text-ink-muted">
            Complaints, technicians, inventory, AMC and claims — one operational workspace with role-aware access.
          </p>
          <ul className="mt-8 flex flex-col gap-4">
            {[
              { icon: Clock, title: 'SLA-aware complaint lifecycle', body: 'Track response and resolution against policy.' },
              { icon: PackageSearch, title: 'Inventory & parts', body: 'Movements, balances and reconciliation.' },
              { icon: ShieldCheck, title: 'Scoped, secure access', body: 'Permissions and record scopes enforced server-side.' },
            ].map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-ink">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span>
                  <span className="block text-base font-semibold text-ink">{title}</span>
                  <span className="block text-sm text-ink-muted">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-ink-subtle">Service Operations Management System</p>
      </div>

      {/* Form column */}
      <div className="flex w-full flex-1 items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Brand />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
