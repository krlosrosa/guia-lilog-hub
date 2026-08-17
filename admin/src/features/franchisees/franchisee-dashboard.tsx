import Link from 'next/link';
import {
  Building2,
  MapPin,
  Percent,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';

import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import type { FranchiseeMeDto } from '~/features/franchisees/franchisee.types';
import { formatCommissionRate } from '~/features/franchisees/franchisee.types';
import {
  formatCityLinkSubtitle,
  getFirstName,
} from '~/features/franchisees/city-link-manager.helpers';

type FranchiseeDashboardProps = {
  profile: FranchiseeMeDto;
};

const quickLinks = [
  {
    icon: TrendingUp,
    title: 'Comissões',
    description: 'Extrato de repasses, indicadores e carteira Asaas.',
    href: '/comissoes',
  },
  {
    icon: Users,
    title: 'Clientes',
    description: 'Adimplência, trial, carência e contato via WhatsApp.',
    href: '/clientes',
  },
] as const;

export function FranchiseeDashboard({ profile }: FranchiseeDashboardProps) {
  const firstName = getFirstName(profile.name);
  const activeCities = profile.cities.filter((city) => city.isActive);

  return (
    <div className="dashboard-enter mx-auto w-full max-w-5xl space-y-8 pb-4">
      <section
        className="franchisee-hero relative overflow-hidden rounded-2xl px-6 py-8 sm:px-10 sm:py-10"
        aria-labelledby="franchisee-welcome-heading"
      >
        <div
          className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-primary-foreground/10 blur-2xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-12 -left-6 h-32 w-32 rounded-full bg-primary-foreground/5 blur-xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl space-y-3">
            <p className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide ring-1 ring-primary-foreground/20">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Portal do Franqueado
            </p>
            <h1
              id="franchisee-welcome-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              Olá, {firstName}
              <span aria-hidden="true"> 👋</span>
            </h1>
            <p className="text-sm leading-relaxed text-primary-foreground/85 sm:text-base">
              Bem-vindo à sua central de operações. Acompanhe comissões, clientes
              e a situação das suas cidades.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3 rounded-xl bg-primary-foreground/10 px-4 py-3 ring-1 ring-primary-foreground/15 backdrop-blur-sm">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-foreground/20 text-sm font-semibold">
              {profile.cities.length}
            </span>
            <div>
              <p className="text-xs font-medium text-primary-foreground/75">
                Território ativo
              </p>
              <p className="text-sm font-semibold">
                {profile.cities.length === 1
                  ? '1 cidade'
                  : `${profile.cities.length} cidades`}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Resumo da conta">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="franchisee-stat-card rounded-xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Taxa de comissão
                </p>
                <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">
                  {formatCommissionRate(profile.commissionRate)}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Percent className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Percentual acordado sobre operações nas suas cidades.
            </p>
          </div>

          <div className="franchisee-stat-card rounded-xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Cidades vinculadas
                </p>
                <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">
                  {profile.cities.length}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {activeCities.length === profile.cities.length
                ? 'Todas as cidades estão ativas.'
                : `${activeCities.length} de ${profile.cities.length} ativas.`}
            </p>
          </div>

          <div className="franchisee-stat-card rounded-xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Status da conta
                </p>
                <p className="mt-2 text-2xl font-semibold tracking-tight">
                  Ativa
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-success-surface)] text-[var(--color-success-default)]">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 truncate text-xs text-muted-foreground">
              {profile.email}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="franchisee-cities-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="franchisee-cities-heading"
              className="text-lg font-semibold tracking-tight text-foreground"
            >
              Suas cidades
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Territórios sob sua gestão no Guia Comercial.
            </p>
          </div>
          <Badge variant="secondary" className="rounded-full px-3 py-1">
            {profile.cities.length}{' '}
            {profile.cities.length === 1 ? 'cidade' : 'cidades'}
          </Badge>
        </div>

        <Card className="card-elevated overflow-hidden rounded-2xl border-border/80">
          <CardContent className="p-0">
            <ul
              className="divide-y divide-border"
              aria-label="Cidades vinculadas ao franqueado"
            >
              {profile.cities.map((city) => (
                <li key={city.cityId}>
                  <article className="franchisee-city-card flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="flex min-w-0 items-start gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <MapPin className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {city.name}
                        </p>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {formatCityLinkSubtitle(city)}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={city.isActive ? 'success' : 'secondary'}
                      className="w-fit rounded-full px-3 py-1 ring-1 ring-[var(--color-success-default)]/20"
                    >
                      {city.isActive ? 'Ativa' : 'Inativa'}
                    </Badge>
                  </article>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="franchisee-quick-links-heading">
        <div className="mb-4 space-y-1">
          <h2
            id="franchisee-quick-links-heading"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Painéis financeiros
          </h2>
          <p className="text-sm text-muted-foreground">
            Acesse extrato de comissões e gestão de clientes da sua franquia.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {quickLinks.map((module) => (
            <article
              key={module.title}
              className="franchisee-roadmap-item rounded-xl p-5"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <module.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-sm font-semibold text-foreground">
                {module.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {module.description}
              </p>
              <Button asChild className="mt-4 min-h-[44px]">
                <Link href={module.href}>Abrir {module.title.toLowerCase()}</Link>
              </Button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
