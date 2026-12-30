'use client';

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Brand } from './Brand';
import { NavList } from './NavList';
import { ExperienceSwitcher } from './ExperienceSwitcher';
import type { NavSection } from '@/constants/navigation';

export interface SidebarProps {
  sections: NavSection[];
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

/** Fixed, collapsible desktop sidebar (lg and up). */
export function Sidebar({ sections, collapsed, onToggleCollapsed }: SidebarProps) {
  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-bg lg:flex',
        collapsed ? 'w-20' : 'w-72',
      )}
    >
      <div className={cn('flex h-16 items-center border-b border-border px-4', collapsed && 'justify-center px-0')}>
        <Brand compact={collapsed} />
      </div>

      {!collapsed && (
        <div className="border-b border-border px-4 py-3">
          <ExperienceSwitcher />
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <NavList sections={sections} collapsed={collapsed} />
      </div>

      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={onToggleCollapsed}
          className={cn(
            'focus-ring flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-ink-muted hover:bg-surface-sunken hover:text-ink',
            collapsed && 'justify-center px-0',
          )}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-5 w-5" aria-hidden />
          ) : (
            <>
              <PanelLeftClose className="h-5 w-5" aria-hidden />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
