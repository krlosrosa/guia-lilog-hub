'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { AdminBreadcrumb } from '~/components/layouts/admin-breadcrumb';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { ConfidenceBadge } from '~/features/taxonomy/components/badges/confidence-badge';
import { IndexStatusBadge } from '~/features/taxonomy/components/badges/index-status-badge';
import { OriginBadge } from '~/features/taxonomy/components/badges/origin-badge';
import { TaxonomyStaleNotice } from '~/features/taxonomy/components/taxonomy-stale-notice';
import type {
  CurationDetailDto,
  SaveCurationCorrectionInput,
  SaveCurationCorrectionResult,
} from '~/features/taxonomy/taxonomy.types';
import type { ActionResult } from '~/lib/action-result';

type SemanticCurationDetailProps = {
  detail: CurationDetailDto;
  listHref?: string;
  breadcrumbHref?: string;
  cityLabel?: string;
  onSaveCorrection: (
    establishmentId: string,
    input: SaveCurationCorrectionInput,
  ) => Promise<ActionResult<SaveCurationCorrectionResult>>;
};

function joinList(values: string[]): string {
  return values.length > 0 ? values.join(', ') : '—';
}

function parseListInput(value: string): string[] {
  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function SemanticCurationDetail({
  detail,
  listHref = '/taxonomia/curadoria',
  breadcrumbHref = '/taxonomia/curadoria',
  cityLabel,
  onSaveCorrection,
}: SemanticCurationDetailProps) {
  const router = useRouter();
  const [categoryId, setCategoryId] = useState(
    detail.humanProfile.categoryId ?? '',
  );
  const [servicesText, setServicesText] = useState(
    detail.humanProfile.services.join(', '),
  );
  const [specialtiesText, setSpecialtiesText] = useState(
    detail.humanProfile.specialties.join(', '),
  );
  const [attributeIds, setAttributeIds] = useState<string[]>(
    detail.humanProfile.attributeIds,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [staleCount, setStaleCount] = useState(0);
  const [pending, startTransition] = useTransition();

  function applySuggestedCategory() {
    if (detail.aiProfile.suggestedCategoryId) {
      setCategoryId(detail.aiProfile.suggestedCategoryId);
    }
  }

  function toggleAttribute(attributeId: string) {
    setAttributeIds((current) =>
      current.includes(attributeId)
        ? current.filter((id) => id !== attributeId)
        : [...current, attributeId],
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSavedMessage(null);

    if (!categoryId) {
      setFormError('Selecione a subcategoria corrigida.');
      return;
    }

    startTransition(async () => {
      const result = await onSaveCorrection(detail.establishment.id, {
        categoryId,
        services: parseListInput(servicesText),
        specialties: parseListInput(specialtiesText),
        attributeIds,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        return;
      }

      setStaleCount(result.data.staleCount);
      setSavedMessage(
        'Correção registrada com origem humana. A reindexação ocorrerá em segundo plano.',
      );
      router.refresh();
    });
  }

  const generatedAtLabel = detail.aiProfile.generatedAt
    ? new Date(detail.aiProfile.generatedAt).toLocaleDateString('pt-BR')
    : null;

  return (
    <div className="admin-page-enter space-y-6">
      <AdminBreadcrumb
        items={[
          { label: 'Curadoria', href: breadcrumbHref },
          { label: detail.establishment.name },
        ]}
      />

      <AdminPageHeader
        title={detail.establishment.name}
        description={`${detail.establishment.cityName} — ${detail.establishment.cityStateCode} · slug: ${detail.establishment.slug}`}
      />

      <div className="flex flex-wrap gap-2">
        <ConfidenceBadge confidence={detail.aiProfile.confidence} />
        <IndexStatusBadge status={detail.indexStatus} />
        <OriginBadge source={detail.humanProfile.source} />
        {generatedAtLabel ? (
          <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
            Gerado em {generatedAtLabel}
            {detail.aiProfile.model ? ` · ${detail.aiProfile.model}` : ''}
          </span>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/80 bg-muted/30">
          <CardHeader>
            <CardTitle
              id="ia-title"
              className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Enriquecimento gerado por IA
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Subcategoria sugerida</dt>
                <dd className="mt-1 font-medium">
                  {detail.aiProfile.suggestedCategoryPath ??
                    detail.aiProfile.suggestedCategoryName ??
                    'Não classificado'}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Serviços</dt>
                <dd className="mt-1">{joinList(detail.aiProfile.services)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Especialidades</dt>
                <dd className="mt-1">{joinList(detail.aiProfile.specialties)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Palavras-chave</dt>
                <dd className="mt-1">{joinList(detail.aiProfile.keywords)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Atributos sugeridos</dt>
                <dd className="mt-1 flex flex-wrap gap-1">
                  {detail.aiProfile.attributeNames.length > 0 ? (
                    detail.aiProfile.attributeNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-md border border-border bg-card px-2 py-0.5 text-xs"
                      >
                        {name}
                      </span>
                    ))
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="card-elevated border-border/80">
          <CardHeader>
            <CardTitle id="edit-title">Correção humana</CardTitle>
            <p className="text-xs text-muted-foreground">
              Campos salvos aqui recebem origem OWNER e não são sobrescritos pela
              IA.
            </p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              {formError ? (
                <Alert variant="destructive">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              ) : null}

              {savedMessage ? (
                <Alert className="border-[color-mix(in_srgb,var(--color-success-default)_30%,transparent)] bg-[var(--color-success-surface)] text-[var(--color-success-foreground)]">
                  <AlertDescription role="status" aria-live="polite">
                    {savedMessage}
                  </AlertDescription>
                </Alert>
              ) : null}

              {staleCount > 0 ? (
                <TaxonomyStaleNotice staleCount={staleCount} cityLabel={cityLabel} />
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="curation-category">Subcategoria</Label>
                <Select value={categoryId || undefined} onValueChange={setCategoryId}>
                  <SelectTrigger id="curation-category" className="min-h-[44px]">
                    <SelectValue placeholder="Selecione a subcategoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {detail.availableCategories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.parentName
                          ? `${category.parentName} → ${category.name}`
                          : category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {detail.aiProfile.suggestedCategoryId ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[44px]"
                    onClick={applySuggestedCategory}
                  >
                    Aplicar sugestão da IA (
                    {detail.aiProfile.suggestedCategoryName ?? 'sugerida'})
                  </Button>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="curation-services">Serviços</Label>
                <textarea
                  id="curation-services"
                  rows={2}
                  value={servicesText}
                  onChange={(event) => setServicesText(event.target.value)}
                  className="input-refined w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm min-h-[44px]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="curation-specialties">Especialidades</Label>
                <textarea
                  id="curation-specialties"
                  rows={2}
                  value={specialtiesText}
                  onChange={(event) => setSpecialtiesText(event.target.value)}
                  className="input-refined w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm min-h-[44px]"
                />
              </div>

              <fieldset>
                <legend className="text-sm font-medium">Atributos</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {detail.availableAttributes.map((attribute) => {
                    const checked = attributeIds.includes(attribute.id);
                    return (
                      <label
                        key={attribute.id}
                        className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                          checked
                            ? 'border-primary/30 bg-primary/5'
                            : 'border-border'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAttribute(attribute.id)}
                        />
                        {attribute.name}
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <Alert className="border-[color-mix(in_srgb,var(--color-warning-default)_30%,transparent)] bg-[var(--color-warning-surface)] text-[var(--color-warning-foreground)]">
                <AlertDescription>
                  Ao salvar, o estabelecimento será marcado como STALE para
                  reindexação assíncrona. A correção humana permanece após a
                  reindexação.
                </AlertDescription>
              </Alert>

              <div className="flex flex-wrap gap-2">
                <Button type="submit" className="min-h-[44px]" disabled={pending}>
                  {pending ? 'Salvando…' : 'Salvar correção'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px]"
                  asChild
                >
                  <Link href={listHref}>Voltar à lista</Link>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
