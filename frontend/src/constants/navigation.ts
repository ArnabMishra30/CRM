import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  UserCog,
  PackageSearch,
  ShieldCheck,
  ReceiptText,
  Wallet,
  BarChart3,
  SlidersHorizontal,
  Briefcase,
  Wrench,
  Calculator,
  Boxes,
  FileText,
  Truck,
  Plug,
  ShoppingCart,
  Package,
  HandCoins,
  MapPin,
  Settings,
} from 'lucide-react';
import type { Experience, SessionView } from '@/types/auth';
import { hasAnyPermission } from '@/lib/permissions';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Any one of these permissions makes the item visible (empty = always). */
  permissions?: string[];
  experiences: Experience[];
  /** False → rendered as a disabled "unavailable" entry (rare; most are live). */
  available?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

const SECTIONS: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, experiences: ['management', 'support', 'technician'], available: true },
      { label: 'My jobs', href: '/jobs', icon: Wrench, permissions: ['complaint:work'], experiences: ['technician'], available: true },
      { label: 'My commission', href: '/commission', icon: HandCoins, permissions: ['commission:read'], experiences: ['technician'], available: true },
    ],
  },
  {
    title: 'Service operations',
    items: [
      { label: 'Complaints', href: '/complaints', icon: ClipboardList, permissions: ['complaint:read'], experiences: ['management', 'support'], available: true },
      { label: 'Customers', href: '/customers', icon: Users, permissions: ['customer:read'], experiences: ['management', 'support'], available: true },
      { label: 'Technicians', href: '/technicians', icon: UserCog, permissions: ['technician:read'], experiences: ['management', 'support'], available: true },
      { label: 'Technician tracking', href: '/tracking', icon: MapPin, permissions: ['complaint:read'], experiences: ['management', 'support'], available: true },
      { label: 'Sales', href: '/sales', icon: ShoppingCart, permissions: ['sales:read'], experiences: ['management', 'support', 'technician'], available: true },
    ],
  },
  {
    title: 'Service & contracts',
    items: [
      { label: 'Inventory', href: '/inventory', icon: PackageSearch, permissions: ['inventory:read'], experiences: ['management', 'support'], available: true },
      { label: 'Products', href: '/products', icon: Package, permissions: ['product:read'], experiences: ['management', 'support'], available: true },
      { label: 'Parts catalogue', href: '/parts', icon: Boxes, permissions: ['inventory:read'], experiences: ['management', 'support'], available: true },
      { label: 'Gate passes', href: '/challans', icon: Truck, permissions: ['inventory:read'], experiences: ['management', 'support'], available: true },
      { label: 'Purchase orders', href: '/purchase-orders', icon: FileText, permissions: ['inventory:read'], experiences: ['management', 'support'], available: true },
      { label: 'AMC', href: '/amc', icon: ShieldCheck, permissions: ['amc:read'], experiences: ['management', 'support'], available: true },
      { label: 'Claims', href: '/claims', icon: ReceiptText, permissions: ['claim:read', 'finance:read'], experiences: ['management'], available: true },
      { label: 'Finance', href: '/finance', icon: Wallet, permissions: ['finance:read'], experiences: ['management'], available: true },
    ],
  },
  {
    title: 'Insights',
    items: [
      { label: 'Reports', href: '/reports', icon: BarChart3, permissions: ['report:read', 'finance:read'], experiences: ['management', 'support'], available: true },
      { label: 'Commission', href: '/commission', icon: HandCoins, permissions: ['commission:read'], experiences: ['management', 'support'], available: true },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'Access & roles', href: '/admin', icon: SlidersHorizontal, permissions: ['rbac:read'], experiences: ['management'], available: true },
      { label: 'Payroll', href: '/payroll', icon: Wallet, permissions: ['payroll:read', 'payroll:config', 'payroll:process'], experiences: ['management'], available: true },
      { label: 'Finance config', href: '/finance-config', icon: Calculator, permissions: ['finance:config:read'], experiences: ['management'], available: true },
      { label: 'Settings', href: '/settings/invoice', icon: Settings, permissions: ['finance:config:read'], experiences: ['management'], available: true },
      { label: 'HR', href: '/hr', icon: Briefcase, permissions: ['hr:read'], experiences: ['management'], available: true },
      { label: 'Integrations', href: '/integrations', icon: Plug, permissions: ['rbac:manage'], experiences: ['management'], available: true },
    ],
  },
];

/** Navigation for a session + active experience, filtered by permission. */
export function buildNavigation(session: SessionView, experience: Experience): NavSection[] {
  return SECTIONS.map((section) => ({
    title: section.title,
    items: section.items.filter(
      (item) =>
        item.experiences.includes(experience) &&
        (!item.permissions || hasAnyPermission(session.permissions, item.permissions)),
    ),
  })).filter((section) => section.items.length > 0);
}
