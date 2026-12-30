'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import type { NavSection } from '@/constants/navigation';

export interface NavListProps {
  sections: NavSection[];
  /** Collapsed (icons-only) desktop rail. */
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function NavList({ sections, collapsed = false, onNavigate }: NavListProps) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-5" aria-label="Primary">
      {sections.map((section) => (
        <div key={section.title}>
          {!collapsed && (
            <p className="mb-2 px-3 text-2xs font-semibold uppercase tracking-wider text-ink-subtle">{section.title}</p>
          )}
          <ul className="flex flex-col gap-1">
            {section.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(item.href + '/');
              const available = item.available ?? false;

              if (!available) {
                // Clearly-disabled "Soon" entry — real nav structure, no dead link.
                return (
                  <li key={item.href}>
                    <span
                      aria-disabled
                      title="Available in a later release"
                      className={cn(
                        'flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2.5 text-base text-ink-subtle',
                        collapsed && 'justify-center px-0',
                      )}
                    >
                      <Icon className="h-[20px] w-[20px] shrink-0 opacity-70" aria-hidden />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          <span className="rounded-full bg-surface-sunken px-1.5 py-0.5 text-2xs font-medium text-ink-subtle">
                            Soon
                          </span>
                        </>
                      )}
                    </span>
                  </li>
                );
              }

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      'focus-ring flex items-center gap-3 rounded-md px-3 py-2.5 text-base font-medium transition-all',
                      collapsed && 'justify-center px-0',
                      active
                        ? 'bg-surface text-primary shadow-neu-sm'
                        : 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
                    )}
                  >
                    <Icon className="h-[20px] w-[20px] shrink-0" aria-hidden />
                    {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
