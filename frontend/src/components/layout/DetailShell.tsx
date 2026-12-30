'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Breadcrumb, Tabs, type Crumb, type TabItem, IconButton } from '@/components/ui';
import { cn } from '@/lib/cn';

export interface DetailShellProps {
  breadcrumbs?: Crumb[];
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Status badge(s) / meta shown next to the title. */
  badges?: React.ReactNode;
  /** Right-aligned action buttons. */
  actions?: React.ReactNode;
  tabs?: TabItem[];
  activeTab?: string;
  onTabChange?: (value: string) => void;
  /** Where the back arrow navigates (default: history back). */
  backHref?: string;
  children: React.ReactNode;
  className?: string;
}

/** Standard detail-page scaffold: back + breadcrumbs + title/badges/actions + tabs. */
export function DetailShell({
  breadcrumbs,
  title,
  subtitle,
  badges,
  actions,
  tabs,
  activeTab,
  onTabChange,
  backHref,
  children,
  className,
}: DetailShellProps) {
  const router = useRouter();
  return (
    <div className={cn('flex flex-col gap-5', className)}>
      <div className="flex flex-col gap-3">
        {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumb items={breadcrumbs} />}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-2">
            <IconButton
              icon={ArrowLeft}
              label="Go back"
              size="sm"
              variant="solid"
              className="mt-0.5 shrink-0"
              onClick={() => (backHref ? router.push(backHref) : router.back())}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="truncate text-2xl font-semibold tracking-tight text-ink">{title}</h1>
                {badges}
              </div>
              {subtitle && <p className="mt-1 text-base text-ink-muted">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>

      {tabs && tabs.length > 0 && activeTab && onTabChange && (
        <Tabs tabs={tabs} value={activeTab} onChange={onTabChange} aria-label="Detail sections" className="border-b border-border pb-2" />
      )}

      <div>{children}</div>
    </div>
  );
}
