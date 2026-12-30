'use client';

import { Drawer } from '@/components/ui';
import type { NavSection } from '@/constants/navigation';
import { Brand } from './Brand';
import { NavList } from './NavList';
import { ExperienceSwitcher } from './ExperienceSwitcher';

export interface MobileNavProps {
  open: boolean;
  onClose: () => void;
  sections: NavSection[];
}

/** Compact navigation drawer for tablet/mobile. */
export function MobileNav({ open, onClose, sections }: MobileNavProps) {
  return (
    <Drawer open={open} onClose={onClose} side="left" ariaLabel="Navigation" widthClassName="w-[min(18rem,85vw)]">
      <div className="flex h-16 items-center border-b border-border px-4">
        <Brand />
      </div>
      <div className="border-b border-border px-4 py-3">
        <ExperienceSwitcher />
      </div>
      <div className="px-3 py-4">
        <NavList sections={sections} onNavigate={onClose} />
      </div>
    </Drawer>
  );
}
