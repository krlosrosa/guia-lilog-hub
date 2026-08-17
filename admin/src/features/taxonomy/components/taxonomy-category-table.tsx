'use client';

import { FolderTree, Pencil } from 'lucide-react';
import { useTransition } from 'react';

import { Badge } from '~/components/ui/badge';
import { CityActivationToggle } from '~/features/taxonomy-city/components/city-activation-toggle';
import { ScopeBadge } from '~/features/taxonomy-city/components/scope-badge';
import type { ScopedCategoryDto } from '~/features/taxonomy-city/taxonomy-city.types';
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
import type { CategoryDto } from '~/features/taxonomy/taxonomy.types';
import { cn } from '~/lib/utils';

type TaxonomyCategoryTableProps = {
  categories: CategoryDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  isActive?: string;
  level?: string;
  basePath?: string;
  paginationQuery?: Record<string, string | undefined>;
  showCityScope?: boolean;
  onEdit?: (category: CategoryDto) => void;
  onToggleStatus?: (
    category: CategoryDto,
    isActive: boolean,
  ) => Promise<void>;
  onToggleActivation?: (
    category: ScopedCategoryDto,
    isActive: boolean,
  ) => Promise<void>;
};

function formatCategoryName(category: CategoryDto): string {
  if (category.parentId) {
    const parentHint = category.parentName ? ` de ${category.parentName}` : '';
    return `↳ ${category.name} (subcategoria${parentHint})`;
  }
  return category.name;
}

function isScopedCategory(category: CategoryDto): category is ScopedCategoryDto {
  return 'scope' in category && 'activeInCity' in category;
}

export function TaxonomyCategoryTable({
  categories,
  page,
  limit,
  total,
  totalPages,
  search,
  isActive,
  level,
  basePath = '/taxonomia/categorias',
  paginationQuery,
  showCityScope = false,
  onEdit,
  onToggleStatus,
  onToggleActivation,
}: TaxonomyCategoryTableProps) {
  const [pending, startTransition] = useTransition();

  function handleToggle(category: CategoryDto) {
    if (!onToggleStatus) {
      return;
    }
    startTransition(async () => {
      await onToggleStatus(category, !category.isActive);
    });
  }

  return (
    <div className="card-elevated overflow-hidden rounded-xl border border-border/80 bg-card">
      <Table>
        <TableCaption className="sr-only">
          Categorias e subcategorias da taxonomia
        </TableCaption>
        <TableHeader>
          <TableRow className="border-border bg-muted/50 hover:bg-muted/50">
            <TableHead className="px-5 py-3.5 font-medium">
              Nome / Hierarquia
            </TableHead>
            <TableHead className="hidden px-5 py-3.5 font-medium md:table-cell">
              Slug
            </TableHead>
            <TableHead className="hidden w-24 px-5 py-3.5 font-medium lg:table-cell">
              Ordem
            </TableHead>
            {showCityScope ? (
              <TableHead className="hidden w-28 px-5 py-3.5 font-medium lg:table-cell">
                Escopo
              </TableHead>
            ) : (
              <TableHead className="hidden w-32 px-5 py-3.5 font-medium xl:table-cell">
                Origem
              </TableHead>
            )}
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
          {categories.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={showCityScope ? 7 : 6} className="p-0">
                <div className="flex flex-col items-center px-6 py-16 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                    <FolderTree
                      className="h-5 w-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-4 font-medium text-foreground">
                    Nenhuma categoria encontrada
                  </p>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    Ajuste os filtros ou cadastre uma nova categoria.
                  </p>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            categories.map((category) => (
              <TableRow
                key={category.id}
                className={cn(
                  'transition-colors hover:bg-muted/40',
                  !category.isActive && 'bg-muted/20',
                )}
              >
                <TableCell
                  className={cn(
                    'px-5 py-4 font-medium text-foreground',
                    category.parentId && 'pl-10',
                  )}
                >
                  {formatCategoryName(category)}
                </TableCell>
                <TableCell className="hidden px-5 py-4 font-mono text-xs text-muted-foreground md:table-cell">
                  {category.slug}
                </TableCell>
                <TableCell className="hidden px-5 py-4 tabular-nums text-muted-foreground lg:table-cell">
                  {category.sortOrder}
                </TableCell>
                {showCityScope && isScopedCategory(category) ? (
                  <TableCell className="hidden px-5 py-4 lg:table-cell">
                    <ScopeBadge scope={category.scope} />
                  </TableCell>
                ) : (
                  <TableCell className="hidden px-5 py-4 xl:table-cell">
                    {category.legacyEnum ? (
                      <Badge variant="secondary" className="rounded-full font-mono text-[10px]">
                        legacy: {category.legacyEnum}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                )}
                <TableCell className="px-5 py-4">
                  {category.isActive ? (
                    <Badge
                      variant="success"
                      className="rounded-full ring-1 ring-[var(--color-success-default)]/20"
                    >
                      Ativa
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="rounded-full ring-1 ring-border">
                      Inativa
                    </Badge>
                  )}
                </TableCell>
                {showCityScope && isScopedCategory(category) ? (
                  <TableCell className="hidden px-5 py-4 xl:table-cell">
                    {category.scope === 'GLOBAL' && onToggleActivation ? (
                      <CityActivationToggle
                        itemName={category.name}
                        checked={category.activeInCity}
                        onCheckedChange={(next) =>
                          onToggleActivation(category, next)
                        }
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {category.activeInCity ? 'Ativo' : 'Inativo'}
                      </span>
                    )}
                  </TableCell>
                ) : null}
                <TableCell className="px-5 py-4 text-right">
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {onEdit &&
                    (!showCityScope ||
                      (isScopedCategory(category) &&
                        category.scope === 'LOCAL')) ? (
                      <>
                        <button
                          type="button"
                          className="inline-flex min-h-[44px] items-center gap-1 px-1 text-sm font-medium text-foreground underline-offset-2 transition-colors hover:underline"
                          onClick={() => onEdit(category)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Editar
                        </button>
                        {onToggleStatus ? (
                          <span className="text-border" aria-hidden="true">
                            |
                          </span>
                        ) : null}
                      </>
                    ) : null}
                    {onToggleStatus &&
                    (!showCityScope ||
                      (isScopedCategory(category) &&
                        category.scope === 'LOCAL')) ? (
                      <button
                        type="button"
                        className="inline-flex min-h-[44px] items-center px-1 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                        disabled={pending}
                        onClick={() => handleToggle(category)}
                        aria-label={
                          category.isActive
                            ? `Desativar ${category.name}`
                            : `Reativar ${category.name}`
                        }
                      >
                        {category.isActive ? 'Desativar' : 'Reativar'}
                      </button>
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
        query={paginationQuery ?? { search, isActive, level }}
        itemLabel="categorias"
      />
    </div>
  );
}
