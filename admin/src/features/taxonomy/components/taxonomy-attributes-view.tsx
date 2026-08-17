'use client';

import { Plus, Search } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import {
  createAttribute,
  setAttributeCategories,
  toggleAttributeStatus,
  updateAttribute,
} from '~/actions/taxonomy/attributes.actions';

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
import { TaxonomyAttributeEditor } from '~/features/taxonomy/components/taxonomy-attribute-editor';
import { TaxonomyAttributeTable } from '~/features/taxonomy/components/taxonomy-attribute-table';
import type { AttributeDto, CategoryDto } from '~/features/taxonomy/taxonomy.types';

type TaxonomyAttributesViewProps = {
  attributes: AttributeDto[];
  categories: CategoryDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  isActive?: string;
};

export function TaxonomyAttributesView({
  attributes,
  categories,
  page,
  limit,
  total,
  totalPages,
  search,
  isActive,
}: TaxonomyAttributesViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [editorMode, setEditorMode] = useState<'hidden' | 'create' | 'edit'>(
    'hidden',
  );
  const [selectedAttribute, setSelectedAttribute] = useState<AttributeDto | null>(
    null,
  );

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
        router.push(`/taxonomia/atributos?${params.toString()}`);
      });
    },
    [router, searchParams],
  );

  return (
    <div className="admin-page-enter space-y-6">
      <AdminPageHeader
        title="Atributos"
        description="Características aplicáveis a categorias (ex.: delivery, estacionamento)."
        actions={
          <Button
            className="min-h-[44px] shrink-0 shadow-sm"
            onClick={() => {
              setSelectedAttribute(null);
              setEditorMode('create');
            }}
          >
            <Plus aria-hidden="true" />
            Novo atributo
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
        onSelect={(attribute) => {
          setSelectedAttribute(attribute);
          setEditorMode('edit');
        }}
        onToggleStatus={async (attribute, nextActive) => {
          await toggleAttributeStatus(attribute.id, nextActive);
          router.refresh();
        }}
      />

      {editorMode !== 'hidden' ? (
        <TaxonomyAttributeEditor
          attribute={editorMode === 'create' ? null : selectedAttribute}
          categories={categories}
          onCancel={() => {
            setEditorMode('hidden');
            setSelectedAttribute(null);
          }}
          onSaved={() => {
            setEditorMode('hidden');
            setSelectedAttribute(null);
            router.refresh();
          }}
          onCreate={createAttribute}
          onUpdate={updateAttribute}
          onSetCategories={setAttributeCategories}
        />
      ) : null}
    </div>
  );
}
