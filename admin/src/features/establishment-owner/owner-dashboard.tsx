import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  MapPin,
  Plus,
  Sparkles,
} from 'lucide-react';

import { Button } from '~/components/ui/button';
import { CityContextChip } from '~/features/establishment-owner/city-context-chip';
import { EstablishmentListCards } from '~/features/establishment-owner/establishment-list-cards';
import { EstablishmentResumeCards } from '~/features/establishment-owner/establishment-resume-cards';
import { EstablishmentTable } from '~/features/establishment-owner/establishment-table';
import {
  countIncompleteEstablishments,
  type EstablishmentListItemDto,
} from '~/features/establishment-owner/establishment.types';
import type { EstablishmentOwnerMeDto } from '~/features/establishment-owner/establishment-owner.types';
import { getFirstName } from '~/features/establishment-owner/owner.helpers';

type OwnerDashboardProps = {
  profile: EstablishmentOwnerMeDto;
  establishments: EstablishmentListItemDto[];
  cityName: string;
  stateCode: string;
};

function buildSummaryText(
  total: number,
  cityName: string,
  incompleteCount: number,
): string {
  const countLabel =
    total === 1 ? '1 estabelecimento' : `${total} estabelecimentos`;
  const incompleteLabel =
    incompleteCount === 1
      ? '1 com cadastro incompleto'
      : `${incompleteCount} com cadastro incompleto`;

  if (incompleteCount > 0) {
    return `${countLabel} em ${cityName} · ${incompleteLabel}`;
  }

  return `${countLabel} em ${cityName}`;
}

export function OwnerDashboard({
  profile,
  establishments,
  cityName,
  stateCode,
}: OwnerDashboardProps) {
  const firstName = getFirstName(profile.name);
  const total = establishments.length;
  const incompleteCount = countIncompleteEstablishments(establishments);
  const completeCount = total - incompleteCount;
  const activeCount = establishments.filter((item) => item.isActive).length;
  const summary = buildSummaryText(total, cityName, incompleteCount);

  return (
    <div className="dashboard-enter mx-auto w-full max-w-5xl space-y-8 pb-4">
      <section
        className="owner-hero relative overflow-hidden rounded-2xl px-6 py-8 sm:px-10 sm:py-10"
        aria-labelledby="owner-welcome-heading"
      >
        <div
          className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-primary-foreground/10 blur-2xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-12 -left-6 h-32 w-32 rounded-full bg-primary-foreground/5 blur-xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <CityContextChip
              cityName={cityName}
              stateCode={stateCode}
              className="bg-primary-foreground/15 text-primary-foreground ring-primary-foreground/25"
            />
            <div className="space-y-3">
              <p className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide ring-1 ring-primary-foreground/20">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Área do estabelecimento
              </p>
              <h1
                id="owner-welcome-heading"
                className="text-2xl font-semibold tracking-tight sm:text-3xl"
              >
                Olá, {firstName}
                <span aria-hidden="true"> 👋</span>
              </h1>
              <p className="text-sm leading-relaxed text-primary-foreground/85 sm:text-base">
                {summary}. Gerencie seus negócios, complete cadastros pendentes e
                mantenha suas informações sempre atualizadas.
              </p>
            </div>
          </div>

          <Button
            asChild
            size="lg"
            className="min-h-[48px] shrink-0 rounded-xl bg-primary-foreground px-5 text-primary hover:bg-primary-foreground/90"
          >
            <Link href="/estabelecimentos/novo">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo estabelecimento
            </Link>
          </Button>
        </div>
      </section>

      {total > 0 ? (
        <section aria-label="Resumo dos estabelecimentos">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="owner-stat-card rounded-xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Total cadastrados
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">
                    {total}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Negócios vinculados à sua conta nesta cidade.
              </p>
            </div>

            <div className="owner-stat-card rounded-xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Cadastros completos
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">
                    {completeCount}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-success-surface)] text-[var(--color-success-default)]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {incompleteCount > 0
                  ? `${incompleteCount} ainda precisam de atenção.`
                  : 'Todos os cadastros estão completos.'}
              </p>
            </div>

            <div className="owner-stat-card rounded-xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Publicados
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">
                    {activeCount}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-muted text-accent-foreground">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Estabelecimentos visíveis no guia da cidade.
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {incompleteCount > 0 ? (
        <EstablishmentResumeCards establishments={establishments} />
      ) : null}

      <section aria-labelledby="owner-establishments-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="owner-establishments-heading"
              className="text-lg font-semibold tracking-tight text-foreground"
            >
              Seus estabelecimentos
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Edite, complete ou adicione novos negócios.
            </p>
          </div>
        </div>

        <EstablishmentListCards establishments={establishments} />
        <EstablishmentTable establishments={establishments} />
      </section>
    </div>
  );
}
