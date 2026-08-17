'use client';

import { Plus, Search } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import {
  createCategory,
  toggleCategoryStatus,
  updateCategory,
} from '~/actions/taxonomy/categories.actions';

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
import { TaxonomyCategoryFormDialog } from '~/features/taxonomy/components/taxonomy-category-form-dialog';
import { TaxonomyCategoryTable } from '~/features/taxonomy/components/taxonomy-category-table';
import { TaxonomyStaleNotice } from '~/features/taxonomy/components/taxonomy-stale-notice';
import type { CategoryDto } from '~/features/taxonomy/taxonomy.types';

type TaxonomyCategoriesViewProps = {
  categories: CategoryDto[];
  parentOptions: CategoryDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  isActive?: string;
  level?: string;
};

export function TaxonomyCategoriesView({
  categories,
  parentOptions,
  page,
  limit,
  total,
  totalPages,
  search,
  isActive,
  level,
}: TaxonomyCategoriesViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryDto | null>(null);
  const [globalStaleCount, setGlobalStaleCount] = useState(0);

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
      params.delete('page');
      startTransition(() => {
        router.push(`/taxonomia/categorias?${params.toString()}`);
      });
    },
    [router, searchParams],
  );

  function openCreate() {
    setEditingCategory(null);
    setDialogOpen(true);
  }

  function openEdit(category: CategoryDto) {
    setEditingCategory(category);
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
        description="Hierarquia raiz → subcategoria. Ordenação por sort_order no backend."
        actions={
          <Button className="min-h-[44px] shrink-0 shadow-sm" onClick={openCreate}>
            <Plus aria-hidden="true" />
            Nova categoria
          </Button>
        }
      />

      {globalStaleCount > 0 ? (
        <TaxonomyStaleNotice staleCount={globalStaleCount} />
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
        onEdit={openEdit}
        onToggleStatus={async (category, nextActive) => {
          await toggleCategoryStatus(category.id, nextActive);
          router.refresh();
        }}
      />

      <TaxonomyCategoryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        category={editingCategory}
        parentOptions={parentOptions}
        onSaved={handleSaved}
        onSubmit={async (input, categoryId) =>
          categoryId
            ? updateCategory(categoryId, input)
            : createCategory(input)
        }
      />
    </div>
  );
}
