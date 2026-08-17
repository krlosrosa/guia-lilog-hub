'use client';

import { Plus, Search } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import {
  createCityCategory,
  setCityCategoryActivation,
  toggleCityCategoryStatus,
  updateCityCategory,
} from '~/actions/taxonomy-city/categories.actions';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import type { ScopedCategoryDto } from '~/features/taxonomy-city/taxonomy-city.types';
import type { CategoryDto } from '~/features/taxonomy/taxonomy.types';
import { TaxonomyCategoryFormDialog } from '~/features/taxonomy/components/taxonomy-category-form-dialog';
import { TaxonomyCategoryTable } from '~/features/taxonomy/components/taxonomy-category-table';
import { TaxonomyStaleNotice } from '~/features/taxonomy/components/taxonomy-stale-notice';

type CityTaxonomyCategoriesViewProps = {
  cityId: string;
  cityLabel: string;
  categories: ScopedCategoryDto[];
  parentOptions: ScopedCategoryDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  isActive?: string;
  level?: string;
};

export function CityTaxonomyCategoriesView({
  cityId,
  cityLabel,
  categories,
  parentOptions,
  page,
  limit,
  total,
  totalPages,
  search,
  isActive,
  level,
}: CityTaxonomyCategoriesViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ScopedCategoryDto | null>(
    null,
  );
  const [globalStaleCount, setGlobalStaleCount] = useState(0);

  const paginationQuery = {
    cidade: cityId,
    search,
    isActive,
    level,
  };

  const pushFilters = useCallback(
    (updates: Record<string, string | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      }
      params.set('cidade', cityId);
      params.delete('page');
      startTransition(() => {
        router.push(`/taxonomia-cidade/categorias?${params.toString()}`);
      });
    },
    [cityId, router, searchParams],
  );

  function openCreate() {
    setEditingCategory(null);
    setDialogOpen(true);
  }

  function openEdit(category: CategoryDto) {
    setEditingCategory(category as ScopedCategoryDto);
    setDialogOpen(true);
  }

  function handleSaved(staleCount: number) {
    setGlobalStaleCount(staleCount);
    router.refresh();
  }

  return (
    <div className="admin-page-enter space-y-6">
      <AdminPageHeader
        title="Categorias"
        description="Itens globais são somente ativáveis; locais podem ser editados."
        actions={
          <Button className="min-h-[44px] shrink-0 shadow-sm" onClick={openCreate}>
            <Plus aria-hidden="true" />
            Nova categoria local
          </Button>
        }
      />

      {globalStaleCount > 0 ? (
        <TaxonomyStaleNotice staleCount={globalStaleCount} cityLabel={cityLabel} />
      ) : null}

      <Card className="card-elevated admin-filters-panel border-border/80">
        <CardContent className="pt-6">
          <form
            className="flex flex-wrap items-end gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              pushFilters({
                search: String(formData.get('search') ?? '').trim() || undefined,
              });
            }}
          >
            <div className="min-w-[220px] flex-1 space-y-2">
              <Label htmlFor="category-search">Buscar</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="category-search"
                  name="search"
                  type="search"
                  key={search}
                  defaultValue={search}
                  placeholder="Nome ou slug"
                  className="input-refined min-h-[44px] bg-muted/40 pl-10"
                  aria-busy={pending}
                />
              </div>
            </div>
            <div className="w-full space-y-2 sm:w-auto sm:min-w-[140px]">
              <Label htmlFor="category-status">Status</Label>
              <Select
                value={isActive || 'all'}
                onValueChange={(value) => {
                  pushFilters({
                    isActive:
                      value === 'all'
                        ? undefined
                        : value === 'active'
                          ? 'true'
                          : 'false',
                  });
                }}
              >
                <SelectTrigger id="category-status" className="min-h-[44px]">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="active">Ativos</SelectItem>
                  <SelectItem value="inactive">Inativos</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-full space-y-2 sm:w-auto sm:min-w-[160px]">
              <Label htmlFor="category-level">Nível</Label>
              <Select
                value={level || 'all'}
                onValueChange={(value) => {
                  pushFilters({
                    level:
                      value === 'all'
                        ? undefined
                        : value === 'root'
                          ? 'root'
                          : 'child',
                  });
                }}
              >
                <SelectTrigger id="category-level" className="min-h-[44px]">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="root">Só raízes</SelectItem>
                  <SelectItem value="child">Só subcategorias</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </form>
        </CardContent>
      </Card>

      <TaxonomyCategoryTable
        categories={categories}
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        search={search}
        isActive={isActive}
        level={level}
        basePath="/taxonomia-cidade/categorias"
        paginationQuery={paginationQuery}
        showCityScope
        onEdit={openEdit}
        onToggleStatus={async (category, nextActive) => {
          await toggleCityCategoryStatus(cityId, category.id, nextActive);
          router.refresh();
        }}
        onToggleActivation={async (category, nextActive) => {
          await setCityCategoryActivation(cityId, category.id, nextActive);
          router.refresh();
        }}
      />

      <TaxonomyCategoryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        category={editingCategory}
        parentOptions={parentOptions}
        scopeHint={`Escopo local · ${cityLabel}`}
        onSaved={handleSaved}
        onSubmit={async (input, categoryId) => {
          const payload = { ...input, cityId };
          return categoryId
            ? updateCityCategory(categoryId, payload)
            : createCityCategory(payload);
        }}
      />
    </div>
  );
}
