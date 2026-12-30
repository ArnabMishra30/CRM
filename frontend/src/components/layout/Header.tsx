'use client';

import { Menu, LogOut, UserRound, KeyRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Avatar, Dropdown, IconButton } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { Brand } from './Brand';
import { NotificationBell } from './NotificationBell';

export interface HeaderProps {
  onOpenMobileNav: () => void;
}

/** Sticky top bar. On mobile it carries the nav toggle + brand; the user menu is always present. */
export function Header({ onOpenMobileNav }: HeaderProps) {
  const { session, logout } = useAuth();
  const router = useRouter();
  const user = session?.user;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur-sm sm:px-6">
      <div className="flex items-center gap-2">
        <IconButton
          icon={Menu}
          label="Open navigation menu"
          variant="solid"
          onClick={onOpenMobileNav}
          className="lg:hidden"
        />
        <div className="lg:hidden">
          <Brand compact />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <NotificationBell />
        <Dropdown
          label="Account menu"
          trigger={
            <span className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 sm:pr-3 sm:shadow-neu-sm sm:bg-surface">
              <Avatar name={user?.fullName ?? 'User'} size="sm" />
              <span className="hidden flex-col text-left leading-tight sm:flex">
                <span className="max-w-[12rem] truncate text-sm font-semibold text-ink">{user?.fullName ?? 'User'}</span>
                <span className="max-w-[12rem] truncate text-xs text-ink-subtle">{user?.email}</span>
              </span>
            </span>
          }
          items={[
            { label: user?.email ?? 'Signed in', icon: UserRound, disabled: true },
            { label: 'Change password', icon: KeyRound, onSelect: () => router.push('/change-password') },
            { label: 'Sign out', icon: LogOut, destructive: true, onSelect: () => void logout() },
          ]}
        />
      </div>
    </header>
  );
}
