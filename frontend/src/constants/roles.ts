import type { Experience, SessionView } from '@/types/auth';
import { hasAnyPermission } from '@/lib/permissions';

/**
 * Which of the three product experiences a signed-in user can access, derived
 * from their ACTUAL backend permissions (not role names alone — two "managers"
 * may hold different permission sets). Backend authorization remains the
 * boundary; this only decides which shell/landing to show.
 */

const MANAGEMENT_SIGNALS = ['report:read', 'finance:read', 'rbac:read', 'rbac:manage', 'hr:read', 'amc:write'];
const SUPPORT_SIGNALS = [
  'complaint:assign',
  'complaint:validate',
  'complaint:parts',
  'complaint:verify',
  'complaint:write',
  'customer:write',
];
const TECHNICIAN_SIGNALS = ['complaint:work'];

export function resolveExperiences(session: Pick<SessionView, 'permissions' | 'user'>): Experience[] {
  const perms = session.permissions;

  // A user with management access (admins and managers) controls everything
  // through the single Management workspace — its navigation is a superset of
  // the operational screens and every item stays permission-gated. We therefore
  // deliberately do NOT also offer Operations and Field Service as separate
  // switchable experiences for them: admins asked for one unified view, not a
  // three-way toggle. (The only items unique to the other shells are the
  // personal, SELF-scoped technician widgets "My jobs" / "My commission", which
  // are empty for a non-technician anyway.)
  if (hasAnyPermission(perms, MANAGEMENT_SIGNALS)) return ['management'];

  const out: Experience[] = [];
  if (hasAnyPermission(perms, SUPPORT_SIGNALS)) out.push('support');
  if (hasAnyPermission(perms, TECHNICIAN_SIGNALS) || session.user.principalType === 'TECHNICIAN') {
    out.push('technician');
  }
  return out;
}

/** The experience a user lands in by default. */
export function primaryExperience(session: Pick<SessionView, 'permissions' | 'user'>): Experience {
  // A technician principal always lands in the field/technician experience.
  if (session.user.principalType === 'TECHNICIAN') return 'technician';
  const available = resolveExperiences(session);
  if (available.includes('management')) return 'management';
  if (available.includes('support')) return 'support';
  if (available.includes('technician')) return 'technician';
  // No recognized operational permissions — show the support shell with an
  // honest limited state rather than fabricating access.
  return 'support';
}

export const EXPERIENCE_LABEL: Record<Experience, string> = {
  management: 'Management',
  support: 'Operations',
  technician: 'Field Service',
};
