'use client';

import { BookText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Alert, AlertDescription } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { ScopeBadge } from '~/features/taxonomy-city/components/scope-badge';
import type { ScopedSynonymDto } from '~/features/taxonomy-city/taxonomy-city.types';
import { TaxonomyPagination } from '~/features/taxonomy/components/taxonomy-pagination';
import { TaxonomyStaleNotice } from '~/features/taxonomy/components/taxonomy-stale-notice';
import {
  synonymFormSchema,
  type SynonymFormValues,
} from '~/features/taxonomy/schemas/synonym.schema';
import {
  TAXONOMY_SYNONYM_DUPLICATE_REASON,
  type AttributeDto,
  type CategoryDto,
  type SynonymDto,
  type SynonymMutationInput,
  type SynonymMutationResult,
} from '~/features/taxonomy/taxonomy.types';
import type { ActionResult } from '~/lib/action-result';

type TaxonomySynonymTableProps = {
  synonyms: SynonymDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  search?: string;
  kind?: string;
  categories: CategoryDto[];
  attributes: AttributeDto[];
  basePath?: string;
  paginationQuery?: Record<string, string | undefined>;
  showCityScope?: boolean;
  allowCreate?: boolean;
  onCreateSynonym?: (
    input: SynonymMutationInput,
  ) => Promise<ActionResult<SynonymMutationResult>>;
  onDeleteSynonym?: (id: string) => Promise<ActionResult<{ staleCount: number }>>;
};

function isScopedSynonym(synonym: SynonymDto): synonym is ScopedSynonymDto {
  return 'scope' in synonym;
}

const EMPTY_FORM: SynonymFormValues = {
  term: '',
  kind: 'CATEGORY',
  targetId: '',
};

function formatTarget(synonym: SynonymDto): string {
  return synonym.targetPath ?? synonym.targetName;
}

export function TaxonomySynonymTable({
  synonyms,
  page,
  limit,
  total,
  totalPages,
  search,
  kind,
  categories,
  attributes,
  basePath = '/taxonomia/sinonimos',
  paginationQuery,
  showCityScope = false,
  allowCreate = true,
  onCreateSynonym,
  onDeleteSynonym,
}: TaxonomySynonymTableProps) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SynonymDto | null>(null);
  const [form, setForm] = useState<SynonymFormValues>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof SynonymFormValues, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [staleCount, setStaleCount] = useState(0);
  const [pending, startTransition] = useTransition();

  const targetOptions =
    form.kind === 'CATEGORY'
      ? categories.filter((item) => item.isActive)
      : attributes.filter((item) => item.isActive);

  function resetForm() {
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError(null);
    setStaleCount(0);
  }

  function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = synonymFormSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof SynonymFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === 'string') {
          nextErrors[key as keyof SynonymFormValues] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    startTransition(async () => {
      if (!onCreateSynonym) {
        setFormError('Operação de cadastro não configurada.');
        return;
      }
      const result = await onCreateSynonym(parsed.data);
      if (!result.ok) {
        if (result.error.reason === TAXONOMY_SYNONYM_DUPLICATE_REASON) {
          setFieldErrors({ term: result.error.message });
          return;
        }
        setFormError(result.error.message);
        return;
      }

      setStaleCount(result.data.staleCount);
      router.refresh();
      if (result.data.staleCount === 0) {
        setCreateOpen(false);
        resetForm();
      }
    });
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) {
      return;
    }

    startTransition(async () => {
      if (!onDeleteSynonym) {
        return;
      }
      const result = await onDeleteSynonym(deleteTarget.id);
      if (!result.ok) {
        setFormError(result.error.message);
        return;
      }
      setDeleteTarget(null);
      router.refresh();
    });
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        {allowCreate && onCreateSynonym ? (
          <Button
            className="min-h-[44px]"
            onClick={() => {
              resetForm();
              setCreateOpen(true);
            }}
          >
            Novo sinônimo
          </Button>
        ) : null}
      </div>

      <div className="card-elevated overflow-hidden rounded-xl border border-border/80 bg-card">
        <Table>
          <TableCaption className="sr-only">
            Sinônimos vinculados a categorias ou atributos
          </TableCaption>
          <TableHeader>
            <TableRow className="border-border bg-muted/50 hover:bg-muted/50">
              <TableHead className="px-5 py-3.5 font-medium">Termo</TableHead>
              {showCityScope ? (
                <TableHead className="px-5 py-3.5 font-medium">Escopo</TableHead>
              ) : null}
              <TableHead className="px-5 py-3.5 font-medium">Tipo</TableHead>
              <TableHead className="px-5 py-3.5 font-medium">Alvo</TableHead>
              <TableHead className="w-36 px-5 py-3.5 text-right font-medium">
                Ações
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {synonyms.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={showCityScope ? 5 : 4} className="p-0">
                  <div className="flex flex-col items-center px-6 py-16 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                      <BookText
                        className="h-5 w-5 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-4 font-medium text-foreground">
                      Nenhum sinônimo encontrado
                    </p>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                      Cadastre termos populares para ampliar a cobertura da busca.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              synonyms.map((synonym) => (
                <TableRow key={synonym.id} className="transition-colors hover:bg-muted/40">
                  <TableCell className="px-5 py-4 font-medium">{synonym.term}</TableCell>
                  {showCityScope && isScopedSynonym(synonym) ? (
                    <TableCell className="px-5 py-4">
                      <ScopeBadge scope={synonym.scope} />
                    </TableCell>
                  ) : null}
                  <TableCell className="px-5 py-4">
                    <Badge variant="secondary" className="rounded-md">
                      {synonym.kind === 'CATEGORY' ? 'Categoria' : 'Atributo'}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-5 py-4 text-muted-foreground">
                    {formatTarget(synonym)}
                  </TableCell>
                  <TableCell className="px-5 py-4 text-right">
                    {onDeleteSynonym &&
                    (!showCityScope ||
                      (isScopedSynonym(synonym) && synonym.scope === 'LOCAL')) ? (
                      <button
                        type="button"
                        className="inline-flex min-h-[44px] items-center px-2 text-sm text-destructive transition-colors hover:underline"
                        onClick={() => setDeleteTarget(synonym)}
                      >
                        Remover
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Somente leitura</span>
                    )}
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
          query={paginationQuery ?? { search, kind }}
          itemLabel="sinônimos"
        />
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo sinônimo</DialogTitle>
            <DialogDescription>
              Termos são únicos por alvo (comparação sem distinção de maiúsculas).
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleCreateSubmit} noValidate>
            {formError ? (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}
            {staleCount > 0 ? <TaxonomyStaleNotice staleCount={staleCount} /> : null}

            <div className="space-y-2">
              <Label htmlFor="synonym-term">Termo</Label>
              <Input
                id="synonym-term"
                value={form.term}
                onChange={(event) => {
                  setForm((current) => ({ ...current, term: event.target.value }));
                  setFieldErrors((current) => ({ ...current, term: undefined }));
                }}
                aria-invalid={Boolean(fieldErrors.term)}
                className="min-h-[44px]"
              />
              {fieldErrors.term ? (
                <p className="text-sm text-destructive" role="alert">
                  {fieldErrors.term}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="synonym-kind">Tipo de alvo</Label>
              <Select
                value={form.kind}
                onValueChange={(value: SynonymFormValues['kind']) => {
                  setForm({ term: form.term, kind: value, targetId: '' });
                }}
              >
                <SelectTrigger id="synonym-kind" className="min-h-[44px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CATEGORY">Categoria</SelectItem>
                  <SelectItem value="ATTRIBUTE">Atributo</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="synonym-target">Alvo</Label>
              <Select
                value={form.targetId || undefined}
                onValueChange={(value) => {
                  setForm((current) => ({ ...current, targetId: value }));
                  setFieldErrors((current) => ({ ...current, targetId: undefined }));
                }}
              >
                <SelectTrigger
                  id="synonym-target"
                  className="min-h-[44px]"
                  aria-invalid={Boolean(fieldErrors.targetId)}
                >
                  <SelectValue placeholder="Selecione o alvo" />
                </SelectTrigger>
                <SelectContent>
                  {targetOptions.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {'parentId' in option && option.parentId
                        ? `↳ ${option.name}`
                        : option.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.targetId ? (
                <p className="text-sm text-destructive" role="alert">
                  {fieldErrors.targetId}
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="min-h-[44px]"
                onClick={() => setCreateOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" className="min-h-[44px]" disabled={pending}>
                {pending ? 'Salvando…' : 'Cadastrar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover sinônimo</DialogTitle>
            <DialogDescription>
              Esta ação não pode ser desfeita. O termo{' '}
              <strong>{deleteTarget?.term}</strong> deixará de ser considerado na
              busca.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              onClick={() => setDeleteTarget(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-[44px]"
              disabled={pending}
              onClick={handleDeleteConfirm}
            >
              Remover
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
