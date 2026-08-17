'use client';

import { Plus, Search } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import {
  createCityAttribute,
  setCityAttributeActivation,
  setCityAttributeCategories,
  toggleCityAttributeStatus,
  updateCityAttribute,
} from '~/actions/taxonomy-city/attributes.actions';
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
import { buildCityQueryString } from '~/features/taxonomy-city/resolve-city-scope';
import type {
  ScopedAttributeDto,
  ScopedCategoryDto,
} from '~/features/taxonomy-city/taxonomy-city.types';
import { TaxonomyAttributeEditor } from '~/features/taxonomy/components/taxonomy-attribute-editor';
import { TaxonomyAttributeTable } from '~/features/taxonomy/components/taxonomy-attribute-table';

type CityTaxonomyAttributesViewProps = {
  cityId: string;
  cityLabel: string;
  attributes: ScopedAttributeDto[];
  categories: ScopedCategoryDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  isActive?: string;
};

export function CityTaxonomyAttributesView({
  cityId,
  attributes,
  categories,
  page,
  limit,
  total,
  totalPages,
  search,
  isActive,
}: CityTaxonomyAttributesViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [editorMode, setEditorMode] = useState<'hidden' | 'create' | 'edit'>(
    'hidden',
  );
  const [selectedAttribute, setSelectedAttribute] =
    useState<ScopedAttributeDto | null>(null);

  const paginationQuery = {
    cidade: cityId,
    search,
    isActive,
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
        router.push(`/taxonomia-cidade/atributos?${params.toString()}`);
      });
    },
    [cityId, router, searchParams],
  );

  return (
    <div className="admin-page-enter space-y-6">
      <AdminPageHeader
        title="Atributos"
        description="Vínculos limitados às categorias efetivas da cidade."
        actions={
          <Button
            className="min-h-[44px] shrink-0 shadow-sm"
            onClick={() => {
              setSelectedAttribute(null);
              setEditorMode('create');
            }}
          >
            <Plus aria-hidden="true" />
            Novo atributo local
          </Button>
        }
      />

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
              <Label htmlFor="attribute-search">Buscar</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="attribute-search"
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
              <Label htmlFor="attribute-status">Status</Label>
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
                <SelectTrigger id="attribute-status" className="min-h-[44px]">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="active">Ativos</SelectItem>
                  <SelectItem value="inactive">Inativos</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </form>
        </CardContent>
      </Card>

      <TaxonomyAttributeTable
        attributes={attributes}
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        search={search}
        isActive={isActive}
        selectedId={selectedAttribute?.id}
        basePath="/taxonomia-cidade/atributos"
        paginationQuery={paginationQuery}
        showCityScope
        onSelect={(attribute) => {
          setSelectedAttribute(attribute as ScopedAttributeDto);
          setEditorMode('edit');
        }}
        onToggleStatus={async (attribute, nextActive) => {
          await toggleCityAttributeStatus(cityId, attribute.id, nextActive);
          router.refresh();
        }}
        onToggleActivation={async (attribute, nextActive) => {
          await setCityAttributeActivation(cityId, attribute.id, nextActive);
          router.refresh();
        }}
      />

      {editorMode !== 'hidden' ? (
        <TaxonomyAttributeEditor
          attribute={editorMode === 'create' ? null : selectedAttribute}
          categories={categories.filter((item) => item.activeInCity)}
          onCancel={() => {
            setEditorMode('hidden');
            setSelectedAttribute(null);
          }}
          onSaved={() => {
            setEditorMode('hidden');
            setSelectedAttribute(null);
            router.refresh();
          }}
          onCreate={async (input) => createCityAttribute({ ...input, cityId })}
          onUpdate={async (id, input) =>
            updateCityAttribute(id, { ...input, cityId })
          }
          onSetCategories={async (attributeId, categoryIds) =>
            setCityAttributeCategories(cityId, attributeId, categoryIds)
          }
        />
      ) : null}
    </div>
  );
}
