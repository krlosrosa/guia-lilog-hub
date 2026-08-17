import type { LucideIcon } from 'lucide-react';
import {
  Film,
  LayoutDashboard,
  Layers,
  Megaphone,
  TrendingUp,
  Users,
} from 'lucide-react';

export type FranchiseeNavItem = {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

export const FRANCHISEE_NAV_ITEMS: FranchiseeNavItem[] = [
  {
    id: 'dashboard',
    href: '/dashboard',
    label: 'Início',
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === '/dashboard',
  },
  {
    id: 'commissions',
    href: '/comissoes',
    label: 'Comissões',
    icon: TrendingUp,
    isActive: (pathname) =>
      pathname === '/comissoes' || pathname.startsWith('/comissoes/'),
  },
  {
    id: 'clients',
    href: '/clientes',
    label: 'Clientes',
    icon: Users,
    isActive: (pathname) =>
      pathname === '/clientes' || pathname.startsWith('/clientes/'),
  },
  {
    id: 'campaigns',
    href: '/campanhas',
    label: 'Campanhas',
    icon: Megaphone,
    isActive: (pathname) =>
      pathname === '/campanhas' || pathname.startsWith('/campanhas/'),
  },
  {
    id: 'city-taxonomy',
    href: '/taxonomia-cidade',
    label: 'Taxonomia da cidade',
    icon: Layers,
    isActive: (pathname) =>
      pathname === '/taxonomia-cidade' ||
      pathname.startsWith('/taxonomia-cidade/'),
  },
  {
    id: 'cinema-agenda',
    href: '/agenda-cinema',
    label: 'Agenda de Cinema',
    icon: Film,
    isActive: (pathname) =>
      pathname === '/agenda-cinema' ||
      pathname.startsWith('/agenda-cinema/'),
  },
];
