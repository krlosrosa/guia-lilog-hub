import type { LucideIcon } from 'lucide-react';
import {
  UtensilsCrossed,
  HeartPulse,
  Scissors,
  Dumbbell,
  ShoppingBag,
  Wrench,
  Car,
  GraduationCap,
} from 'lucide-react';

export type BusinessPlan = 'free' | 'premium' | 'gold' | 'silver';

export interface MockCategory {
  id: string;
  name: string;
  icon: LucideIcon;
  color: string;
}

export interface MockBusiness {
  id: string;
  name: string;
  logo: string;
  shortDescription: string;
  category: string;
  rating: number;
  reviewCount: number;
  phone: string;
  whatsapp: string;
  plan: BusinessPlan;
  isOpen: boolean;
}

export interface MockCoupon {
  id: string;
  title: string;
  businessName: string;
  description: string;
  discount: string;
  code: string;
  validUntil: string;
}

export const categories: MockCategory[] = [
  { id: 'restaurantes', name: 'Restaurantes', icon: UtensilsCrossed, color: '#EF4444' },
  { id: 'saude', name: 'Saúde', icon: HeartPulse, color: '#3B82F6' },
  { id: 'beleza', name: 'Beleza', icon: Scissors, color: '#A855F7' },
  { id: 'fitness', name: 'Fitness', icon: Dumbbell, color: '#22C55E' },
  { id: 'moda', name: 'Moda', icon: ShoppingBag, color: '#EC4899' },
  { id: 'servicos', name: 'Serviços', icon: Wrench, color: '#F59E0B' },
  { id: 'auto', name: 'Auto', icon: Car, color: '#6366F1' },
  { id: 'educacao', name: 'Educação', icon: GraduationCap, color: '#14B8A6' },
];

const businesses: MockBusiness[] = [
  {
    id: '1',
    name: 'Sabor & Arte',
    logo: '/placeholder.svg',
    shortDescription: 'Culinária contemporânea com ingredientes locais e ambiente acolhedor.',
    category: 'Restaurantes',
    rating: 4.8,
    reviewCount: 124,
    phone: '5511999990001',
    whatsapp: '5511999990001',
    plan: 'premium',
    isOpen: true,
  },
  {
    id: '2',
    name: 'Clínica Vida',
    logo: '/placeholder.svg',
    shortDescription: 'Atendimento humanizado com especialistas em clínica geral e pediatria.',
    category: 'Saúde',
    rating: 4.6,
    reviewCount: 89,
    phone: '5511999990002',
    whatsapp: '5511999990002',
    plan: 'gold',
    isOpen: true,
  },
  {
    id: '3',
    name: 'Beleza Pura',
    logo: '/placeholder.svg',
    shortDescription: 'Salão completo com tratamentos capilares, unhas e estética facial.',
    category: 'Beleza',
    rating: 4.9,
    reviewCount: 203,
    phone: '5511999990003',
    whatsapp: '5511999990003',
    plan: 'premium',
    isOpen: true,
  },
  {
    id: '4',
    name: 'TechSolve',
    logo: '/placeholder.svg',
    shortDescription: 'Assistência técnica especializada em notebooks, celulares e periféricos.',
    category: 'Serviços',
    rating: 4.4,
    reviewCount: 56,
    phone: '5511999990004',
    whatsapp: '5511999990004',
    plan: 'silver',
    isOpen: false,
  },
  {
    id: '5',
    name: 'FitMax',
    logo: '/placeholder.svg',
    shortDescription: 'Academia completa com musculação, aulas coletivas e personal trainers.',
    category: 'Fitness',
    rating: 4.7,
    reviewCount: 178,
    phone: '5511999990005',
    whatsapp: '5511999990005',
    plan: 'premium',
    isOpen: true,
  },
  {
    id: '6',
    name: 'Padaria do Bairro',
    logo: '/placeholder.svg',
    shortDescription: 'Pães artesanais, doces caseiros e café da manhã todos os dias.',
    category: 'Restaurantes',
    rating: 4.5,
    reviewCount: 67,
    phone: '5511999990006',
    whatsapp: '5511999990006',
    plan: 'free',
    isOpen: true,
  },
  {
    id: '7',
    name: 'Auto Center SP',
    logo: '/placeholder.svg',
    shortDescription: 'Mecânica geral, alinhamento, balanceamento e revisão completa.',
    category: 'Auto',
    rating: 4.3,
    reviewCount: 42,
    phone: '5511999990007',
    whatsapp: '5511999990007',
    plan: 'silver',
    isOpen: true,
  },
  {
    id: '8',
    name: 'Boutique Elegance',
    logo: '/placeholder.svg',
    shortDescription: 'Moda feminina com as últimas tendências e atendimento personalizado.',
    category: 'Moda',
    rating: 4.8,
    reviewCount: 95,
    phone: '5511999990008',
    whatsapp: '5511999990008',
    plan: 'gold',
    isOpen: false,
  },
];

export const coupons: MockCoupon[] = [
  {
    id: 'c1',
    title: 'Jantar Especial',
    businessName: 'Sabor & Arte',
    description: 'Desconto exclusivo no menu degustação de segunda a quinta.',
    discount: '20% OFF',
    code: 'SABOR20',
    validUntil: '2026-08-31',
  },
  {
    id: 'c2',
    title: 'Combo Beleza',
    businessName: 'Beleza Pura',
    description: 'Escova + hidratação profunda com produtos premium.',
    discount: 'R$49',
    code: 'BELEZA49',
    validUntil: '2026-08-25',
  },
  {
    id: 'c3',
    title: 'Primeira Mensalidade',
    businessName: 'FitMax',
    description: 'Matrícula grátis e primeira mensalidade por nossa conta.',
    discount: 'GRÁTIS',
    code: 'FITMAX1',
    validUntil: '2026-09-15',
  },
  {
    id: 'c4',
    title: 'Check-up Completo',
    businessName: 'Clínica Vida',
    description: 'Consulta + exames básicos com condição especial.',
    discount: '15% OFF',
    code: 'VIDA15',
    validUntil: '2026-08-20',
  },
];

export function getPremiumBusinesses(): MockBusiness[] {
  return businesses.filter((business) => business.plan === 'premium');
}

export function getTrendingBusinesses(): MockBusiness[] {
  return [...businesses]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);
}
