import type { LucideIcon } from 'lucide-react';
import { Building2, CreditCard, FileText, Layers, Star } from 'lucide-react';

export type OwnerNavItem = {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

export const OWNER_NAV_ITEMS: OwnerNavItem[] = [
  {
    id: 'establishments',
    href: '/estabelecimentos',
    label: 'Meus estabelecimentos',
    icon: Building2,
    isActive: (pathname) =>
      pathname === '/estabelecimentos' ||
      pathname.startsWith('/estabelecimentos/'),
  },
  {
    id: 'subscriptions',
    href: '/assinaturas',
    label: 'Assinaturas',
    icon: CreditCard,
    isActive: (pathname) =>
      pathname === '/assinaturas' ||
      pathname.startsWith('/assinaturas/contratar'),
  },
  {
    id: 'addons-catalog',
    href: '/assinaturas/catalogo',
    label: 'Módulos & Serviços',
    icon: Layers,
    isActive: (pathname) => pathname.startsWith('/assinaturas/catalogo'),
  },
  {
    id: 'invoices',
    href: '/faturas',
    label: 'Faturas',
    icon: FileText,
    isActive: (pathname) => pathname === '/faturas' || pathname.startsWith('/faturas/'),
  },
  {
    id: 'reviews',
    href: '/avaliacoes',
    label: 'Avaliações',
    icon: Star,
    isActive: (pathname) =>
      pathname === '/avaliacoes' || pathname.startsWith('/avaliacoes/'),
  },
];
