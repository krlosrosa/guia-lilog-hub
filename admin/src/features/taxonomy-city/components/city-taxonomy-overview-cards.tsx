import { ArrowRight, BookOpen, Layers, Sparkles, Tags } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { AdminStatCard } from '~/components/layouts/admin-stat-card';
import type { CityTaxonomyOverviewMetrics } from '~/features/taxonomy-city/taxonomy-city.types';
import { CITY_SEARCH_PARAM } from '~/features/taxonomy-city/taxonomy-city.types';
import { cn } from '~/lib/utils';

type CityTaxonomyOverviewCardsProps = {
  cityId: string;
  metrics: CityTaxonomyOverviewMetrics;
  curationPendingCount: number;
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

function buildHref(path: string, cityId: string): string {
  return `${path}?${CITY_SEARCH_PARAM}=${encodeURIComponent(cityId)}`;
}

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
          !isWarning && 'group-hover:border-primary/25 group-hover:shadow-md',
        )}
      />
    </Link>
  );
}

export function CityTaxonomyOverviewCards({
  cityId,
  metrics,
  curationPendingCount,
}: CityTaxonomyOverviewCardsProps) {
  const { categories, attributes, synonyms } = metrics;
  const curationHasPending = curationPendingCount > 0;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricLinkCard
        href={buildHref('/taxonomia-cidade/categorias', cityId)}
        label="Categorias ativas"
        value={categories.total}
        ariaLabel={`Categorias ativas: ${categories.total}. ${categories.global} globais e ${categories.local} locais`}
        hint={`${categories.global} globais · ${categories.local} locais · ${categories.rootCount} raízes`}
        icon={<Layers className="h-4 w-4" />}
      />
      <MetricLinkCard
        href={buildHref('/taxonomia-cidade/atributos', cityId)}
        label="Atributos ativos"
        value={attributes.total}
        ariaLabel={`Atributos ativos: ${attributes.total}. ${attributes.global} globais e ${attributes.local} locais`}
        hint={`${attributes.global} globais · ${attributes.local} locais`}
        icon={<Tags className="h-4 w-4" />}
      />
      <MetricLinkCard
        href={buildHref('/taxonomia-cidade/sinonimos', cityId)}
        label="Sinônimos"
        value={synonyms.total}
        ariaLabel={`Sinônimos: ${synonyms.total}. ${synonyms.global} globais e ${synonyms.local} locais`}
        hint={`${synonyms.global} globais · ${synonyms.local} locais`}
        icon={<BookOpen className="h-4 w-4" />}
      />
      <MetricLinkCard
        href={buildHref('/taxonomia-cidade/curadoria', cityId)}
        label="Pendências curadoria"
        value={curationPendingCount}
        ariaLabel={`Pendências de curadoria: ${curationPendingCount}. baixa confiança ou STALE`}
        hint="baixa confiança ou STALE"
        variant={curationHasPending ? 'warning-highlight' : 'default'}
        icon={<Sparkles className="h-4 w-4" />}
      />
    </div>
  );
}
