'use client';

import { Tags } from 'lucide-react';
import { useTransition } from 'react';

import { Badge } from '~/components/ui/badge';
import { CityActivationToggle } from '~/features/taxonomy-city/components/city-activation-toggle';
import { ScopeBadge } from '~/features/taxonomy-city/components/scope-badge';
import type { ScopedAttributeDto } from '~/features/taxonomy-city/taxonomy-city.types';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { TaxonomyPagination } from '~/features/taxonomy/components/taxonomy-pagination';
import type { AttributeDto } from '~/features/taxonomy/taxonomy.types';
import { cn } from '~/lib/utils';

type TaxonomyAttributeTableProps = {
  attributes: AttributeDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  isActive?: string;
  selectedId?: string | null;
  basePath?: string;
  paginationQuery?: Record<string, string | undefined>;
  showCityScope?: boolean;
  onSelect?: (attribute: AttributeDto) => void;
  onCreate?: () => void;
  onToggleStatus?: (
    attribute: AttributeDto,
    isActive: boolean,
  ) => Promise<void>;
  onToggleActivation?: (
    attribute: ScopedAttributeDto,
    isActive: boolean,
  ) => Promise<void>;
};

function isScopedAttribute(attribute: AttributeDto): attribute is ScopedAttributeDto {
  return 'scope' in attribute && 'activeInCity' in attribute;
}

function formatLinkedCategories(attribute: AttributeDto): string {
  if (attribute.linkedCategories && attribute.linkedCategories.length > 0) {
    return attribute.linkedCategories.map((item) => item.name).join(', ');
  }
  if (attribute.linkedCategoryCount > 0) {
    return `${attribute.linkedCategoryCount} categorias`;
  }
  return 'Nenhuma';
}

export function TaxonomyAttributeTable({
  attributes,
  page,
  limit,
  total,
  totalPages,
  search,
  isActive,
  selectedId,
  basePath = '/taxonomia/atributos',
  paginationQuery,
  showCityScope = false,
  onSelect,
  onToggleStatus,
  onToggleActivation,
}: TaxonomyAttributeTableProps) {
  const [pending, startTransition] = useTransition();

  function handleToggle(attribute: AttributeDto) {
    if (!onToggleStatus) {
      return;
    }
    startTransition(async () => {
      await onToggleStatus(attribute, !attribute.isActive);
    });
  }

  return (
    <div className="card-elevated overflow-hidden rounded-xl border border-border/80 bg-card">
      <Table>
        <TableCaption className="sr-only">
          Atributos da taxonomia e categorias vinculadas
        </TableCaption>
        <TableHeader>
          <TableRow className="border-border bg-muted/50 hover:bg-muted/50">
            <TableHead className="px-5 py-3.5 font-medium">Nome</TableHead>
            <TableHead className="hidden px-5 py-3.5 font-medium md:table-cell">
              Slug
            </TableHead>
            <TableHead className="px-5 py-3.5 font-medium">
              Categorias vinculadas
            </TableHead>
            {showCityScope ? (
              <TableHead className="hidden w-28 px-5 py-3.5 font-medium lg:table-cell">
                Escopo
              </TableHead>
            ) : null}
            <TableHead className="w-28 px-5 py-3.5 font-medium">Status</TableHead>
            {showCityScope ? (
              <TableHead className="hidden w-40 px-5 py-3.5 font-medium xl:table-cell">
                Ativo na cidade
              </TableHead>
            ) : null}
            <TableHead className="w-44 px-5 py-3.5 text-right font-medium">
              Ações
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {attributes.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={showCityScope ? 6 : 5} className="p-0">
                <div className="flex flex-col items-center px-6 py-16 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                    <Tags
                      className="h-5 w-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-4 font-medium text-foreground">
                    Nenhum atributo encontrado
                  </p>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    Cadastre um atributo para enriquecer filtros da busca.
                  </p>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            attributes.map((attribute) => (
              <TableRow
                key={attribute.id}
                className={cn(
                  'transition-colors hover:bg-muted/40',
                  selectedId === attribute.id && 'bg-primary/5',
                  !attribute.isActive && 'bg-muted/20',
                )}
              >
                <TableCell className="px-5 py-4 font-medium text-foreground">
                  {attribute.name}
                </TableCell>
                <TableCell className="hidden px-5 py-4 font-mono text-xs text-muted-foreground md:table-cell">
                  {attribute.slug}
                </TableCell>
                <TableCell className="px-5 py-4 text-sm text-muted-foreground">
                  {formatLinkedCategories(attribute)}
                </TableCell>
                {showCityScope && isScopedAttribute(attribute) ? (
                  <TableCell className="hidden px-5 py-4 lg:table-cell">
                    <ScopeBadge scope={attribute.scope} />
                  </TableCell>
                ) : null}
                <TableCell className="px-5 py-4">
                  {attribute.isActive ? (
                    <Badge
                      variant="success"
                      className="rounded-full ring-1 ring-[var(--color-success-default)]/20"
                    >
                      Ativo
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="rounded-full ring-1 ring-border">
                      Inativo
                    </Badge>
                  )}
                </TableCell>
                {showCityScope && isScopedAttribute(attribute) ? (
                  <TableCell className="hidden px-5 py-4 xl:table-cell">
                    {attribute.scope === 'GLOBAL' && onToggleActivation ? (
                      <CityActivationToggle
                        itemName={attribute.name}
                        checked={attribute.activeInCity}
                        onCheckedChange={(next) =>
                          onToggleActivation(attribute, next)
                        }
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {attribute.activeInCity ? 'Ativo' : 'Inativo'}
                      </span>
                    )}
                  </TableCell>
                ) : null}
                <TableCell className="px-5 py-4 text-right">
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {onSelect &&
                    (!showCityScope ||
                      (isScopedAttribute(attribute) &&
                        attribute.scope === 'LOCAL')) ? (
                      <button
                        type="button"
                        className="inline-flex min-h-[44px] items-center px-1 text-sm font-medium text-foreground underline-offset-2 transition-colors hover:underline"
                        onClick={() => onSelect(attribute)}
                      >
                        Editar
                      </button>
                    ) : null}
                    {onToggleStatus &&
                    (!showCityScope ||
                      (isScopedAttribute(attribute) &&
                        attribute.scope === 'LOCAL')) ? (
                      <>
                        {onSelect ? (
                          <span className="text-border" aria-hidden="true">
                            |
                          </span>
                        ) : null}
                        <button
                          type="button"
                          className="inline-flex min-h-[44px] items-center px-1 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                          disabled={pending}
                          onClick={() => handleToggle(attribute)}
                          aria-label={
                            attribute.isActive
                              ? `Desativar ${attribute.name}`
                              : `Reativar ${attribute.name}`
                          }
                        >
                          {attribute.isActive ? 'Desativar' : 'Reativar'}
                        </button>
                      </>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <TaxonomyPagination
        basePath={basePath}
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        query={paginationQuery ?? { search, isActive }}
        itemLabel="atributos"
      />
    </div>
  );
}
