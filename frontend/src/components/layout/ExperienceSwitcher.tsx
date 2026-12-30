'use client';

import { Layers, Check, ChevronDown } from 'lucide-react';
import { Dropdown } from '@/components/ui';
import { EXPERIENCE_LABEL } from '@/constants/roles';
import { useExperience } from './ShellContext';

/**
 * Lets a user who legitimately holds more than one experience switch the shell
 * they're viewing. Experiences are derived from real backend permissions, so a
 * single-experience user sees a static label (no fake choice).
 */
export function ExperienceSwitcher() {
  const { experience, setExperience, available } = useExperience();

  if (available.length <= 1) {
    return (
      <div className="flex items-center gap-2 rounded-md bg-surface px-3 py-2 shadow-neu-sm">
        <Layers className="h-4 w-4 text-primary" aria-hidden />
        <span className="text-sm font-medium text-ink">{EXPERIENCE_LABEL[experience]}</span>
      </div>
    );
  }

  return (
    <Dropdown
      label="Switch workspace"
      align="start"
      className="w-full"
      triggerClassName="block w-full"
      menuClassName="w-[15rem]"
      trigger={
        <span className="flex w-full items-center justify-between gap-2 rounded-md bg-surface px-3 py-2 shadow-neu-sm">
          <span className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" aria-hidden />
            <span className="text-sm font-medium text-ink">{EXPERIENCE_LABEL[experience]}</span>
          </span>
          <ChevronDown className="h-4 w-4 text-ink-subtle" aria-hidden />
        </span>
      }
      items={available.map((exp) => ({
        label: EXPERIENCE_LABEL[exp],
        icon: exp === experience ? Check : undefined,
        onSelect: () => setExperience(exp),
      }))}
    />
  );
}
