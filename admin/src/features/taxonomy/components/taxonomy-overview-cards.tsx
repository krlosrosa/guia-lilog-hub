import { ArrowRight, BookOpen, Layers, Sparkles, Tags } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { AdminStatCard } from '~/components/layouts/admin-stat-card';
import { cn } from '~/lib/utils';

export type TaxonomyOverviewMetrics = {
  categories: {
    total: number;
    rootCount: number;
    subcategoryCount: number;
  };
  attributes: {
    total: number;
  };
  synonyms: {
    total: number;
  };
  curation: {
    pendingCount: number;
    subtitle?: string;
  };
};

export type TaxonomyOverviewCardsProps = {
  metrics: TaxonomyOverviewMetrics;
};

type MetricLinkCardProps = {
  href: string;
  label: string;
  value: number;
  ariaLabel: string;
  hint?: string;
  variant?: 'default' | 'warning-highlight';
  icon: ReactNode;
};

function MetricLinkCard({
  href,
  label,
  value,
  ariaLabel,
  hint,
  variant = 'default',
  icon,
}: MetricLinkCardProps) {
  const isWarning = variant === 'warning-highlight';

  return (
    <Link
      href={href}
      className="admin-stat-card-link group rounded-xl focus-visible:outline-none"
      aria-label={`${ariaLabel}. Ir para ${label}`}
    >
      <AdminStatCard
        label={label}
        value={value}
        hint={hint}
        variant={isWarning ? 'warning' : 'default'}
        decorative
        icon={
          <span className="flex items-center gap-1">
            {icon}
            <ArrowRight
              className="admin-stat-card-arrow h-3.5 w-3.5"
              aria-hidden="true"
            />
          </span>
        }
        className={cn(
          'h-full',
          !isWarning &&
            'group-hover:border-primary/25 group-hover:shadow-md',
        )}
      />
    </Link>
  );
}

export function TaxonomyOverviewCards({ metrics }: TaxonomyOverviewCardsProps) {
  const { categories, attributes, synonyms, curation } = metrics;
  const curationHasPending = curation.pendingCount > 0;
  const curationSubtitle =
    curation.subtitle ?? 'baixa confiança ou STALE';

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricLinkCard
        href="/taxonomia/categorias"
        label="Categorias ativas"
        value={categories.total}
        ariaLabel={`Categorias ativas: ${categories.total}. ${categories.rootCount} raízes e ${categories.subcategoryCount} subcategorias`}
        hint={`${categories.rootCount} raízes · ${categories.subcategoryCount} sub`}
        icon={<Layers className="h-4 w-4" />}
      />
      <MetricLinkCard
        href="/taxonomia/atributos"
        label="Atributos ativos"
        value={attributes.total}
        ariaLabel={`Atributos ativos: ${attributes.total}`}
        icon={<Tags className="h-4 w-4" />}
      />
      <MetricLinkCard
        href="/taxonomia/sinonimos"
        label="Sinônimos"
        value={synonyms.total}
        ariaLabel={`Sinônimos: ${synonyms.total}`}
        icon={<BookOpen className="h-4 w-4" />}
      />
      <MetricLinkCard
        href="/taxonomia/curadoria"
        label="Pendências curadoria"
        value={curation.pendingCount}
        ariaLabel={`Pendências de curadoria: ${curation.pendingCount}. ${curationSubtitle}`}
        hint={curationSubtitle}
        variant={curationHasPending ? 'warning-highlight' : 'default'}
        icon={<Sparkles className="h-4 w-4" />}
      />
    </div>
  );
}
