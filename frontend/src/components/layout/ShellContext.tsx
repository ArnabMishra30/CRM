'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import type { Experience, SessionView } from '@/types/auth';
import { primaryExperience, resolveExperiences } from '@/constants/roles';

interface ExperienceContextValue {
  experience: Experience;
  setExperience: (e: Experience) => void;
  available: Experience[];
}

const ExperienceContext = createContext<ExperienceContextValue | null>(null);

export function ExperienceProvider({ session, children }: { session: SessionView; children: React.ReactNode }) {
  const available = useMemo(() => {
    const list = resolveExperiences(session);
    return list.length > 0 ? list : (['support'] as Experience[]);
  }, [session]);
  const [experience, setExperience] = useState<Experience>(() => {
    // Clamp to what's actually available so a derived primary can never land
    // outside the switchable set (e.g. a collapsed single-experience user).
    const primary = primaryExperience(session);
    return available.includes(primary) ? primary : available[0];
  });

  const value = useMemo<ExperienceContextValue>(
    () => ({ experience, setExperience, available }),
    [experience, available],
  );

  return <ExperienceContext.Provider value={value}>{children}</ExperienceContext.Provider>;
}

export function useExperience(): ExperienceContextValue {
  const ctx = useContext(ExperienceContext);
  if (!ctx) throw new Error('useExperience must be used within <ExperienceProvider>.');
  return ctx;
}
