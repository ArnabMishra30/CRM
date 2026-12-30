'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { buildNavigation } from '@/constants/navigation';
import { ExperienceProvider, useExperience } from './ShellContext';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { MobileNav } from './MobileNav';

const COLLAPSE_KEY = 'soms.sidebar.collapsed';

function ShellBody({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const { experience } = useExperience();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === '1');
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      return next;
    });
  };

  const sections = useMemo(
    () => (session ? buildNavigation(session, experience) : []),
    [session, experience],
  );

  return (
    <div className="flex min-h-screen bg-bg">
      <Sidebar sections={sections} collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      <MobileNav open={mobileOpen} onClose={() => setMobileOpen(false)} sections={sections} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileNav={() => setMobileOpen(true)} />
        <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}

/** Authenticated application shell: sidebar + header + content region. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  if (!session) return null; // AuthGuard guarantees a session before rendering.
  return (
    <ExperienceProvider session={session}>
      <ShellBody>{children}</ShellBody>
    </ExperienceProvider>
  );
}
