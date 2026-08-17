'use client';

import { Search } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useTransition } from 'react';

import {
  createSynonym,
  deleteSynonym,
} from '~/actions/taxonomy/synonyms.actions';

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
import { TaxonomySynonymTable } from '~/features/taxonomy/components/taxonomy-synonym-table';
import type {
  AttributeDto,
  CategoryDto,
  SynonymDto,
} from '~/features/taxonomy/taxonomy.types';

type TaxonomySynonymsViewProps = {
  synonyms: SynonymDto[];
  categories: CategoryDto[];
  attributes: AttributeDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  kind?: string;
};

export function TaxonomySynonymsView({
  synonyms,
  categories,
  attributes,
  page,
  limit,
  total,
  totalPages,
  search,
  kind,
}: TaxonomySynonymsViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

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
        router.push(`/taxonomia/sinonimos?${params.toString()}`);
      });
    },
    [router, searchParams],
  );

  return (
    <div className="admin-page-enter space-y-6">
      <AdminPageHeader
        title="Sinônimos"
        description="Termos populares vinculados a categorias ou atributos."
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
              <Label htmlFor="synonym-search">Buscar termo</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="synonym-search"
                  name="search"
                  type="search"
                  key={search}
                  defaultValue={search}
                  placeholder="Ex.: barbeiro"
                  className="input-refined min-h-[44px] bg-muted/40 pl-10"
                  aria-busy={pending}
                />
              </div>
            </div>
            <div className="w-full space-y-2 sm:w-auto sm:min-w-[160px]">
              <Label htmlFor="synonym-kind">Tipo de alvo</Label>
              <Select
                value={kind || 'all'}
                onValueChange={(value) => {
                  pushFilters({
                    kind:
                      value === 'all'
                        ? undefined
                        : value === 'category'
                          ? 'CATEGORY'
                          : 'ATTRIBUTE',
                  });
                }}
              >
                <SelectTrigger id="synonym-kind" className="min-h-[44px]">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="category">Categoria</SelectItem>
                  <SelectItem value="attribute">Atributo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </form>
        </CardContent>
      </Card>

      <TaxonomySynonymTable
        synonyms={synonyms}
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        search={search}
        kind={kind}
        categories={categories}
        attributes={attributes}
        onCreateSynonym={createSynonym}
        onDeleteSynonym={deleteSynonym}
      />
    </div>
  );
}
