'use client';

import { useMemo, useState, useTransition } from 'react';

import { Alert, AlertDescription } from '~/components/ui/alert';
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
import { TaxonomyStaleNotice } from '~/features/taxonomy/components/taxonomy-stale-notice';
import {
  categoryFormSchema,
  type CategoryFormValues,
} from '~/features/taxonomy/schemas/category.schema';
import {
  TAXONOMY_CYCLE_REASON,
  TAXONOMY_HAS_DEPENDENCIES_REASON,
  TAXONOMY_SLUG_DUPLICATE_REASON,
  type CategoryDto,
  type CategoryMutationInput,
  type CategoryMutationResult,
} from '~/features/taxonomy/taxonomy.types';
import type { ActionResult } from '~/lib/action-result';

type TaxonomyCategoryFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category?: CategoryDto | null;
  parentOptions: CategoryDto[];
  scopeHint?: string;
  onSaved?: (staleCount: number) => void;
  onSubmit: (
    input: CategoryMutationInput,
    categoryId?: string,
  ) => Promise<ActionResult<CategoryMutationResult>>;
};

const EMPTY_FORM: CategoryFormValues = {
  name: '',
  slug: '',
  parentId: null,
  sortOrder: 0,
  legacyEnum: null,
};

function TaxonomyCategoryFormDialogContent({
  open,
  onOpenChange,
  category,
  parentOptions,
  scopeHint,
  onSaved,
  onSubmit,
}: TaxonomyCategoryFormDialogProps) {
  const isEdit = Boolean(category);
  const [form, setForm] = useState<CategoryFormValues>(() =>
    category
      ? {
          name: category.name,
          slug: category.slug,
          parentId: category.parentId,
          sortOrder: category.sortOrder,
          legacyEnum: category.legacyEnum,
        }
      : EMPTY_FORM,
  );
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof CategoryFormValues, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [staleCount, setStaleCount] = useState(0);
  const [pending, startTransition] = useTransition();

  const excludedParentIds = useMemo(() => {
    if (!category) {
      return new Set<string>();
    }
    const blocked = new Set<string>([category.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const option of parentOptions) {
        if (
          option.parentId &&
          blocked.has(option.parentId) &&
          !blocked.has(option.id)
        ) {
          blocked.add(option.id);
          changed = true;
        }
      }
    }
    return blocked;
  }, [category, parentOptions]);

  const selectableParents = parentOptions.filter(
    (option) => !excludedParentIds.has(option.id) && option.isActive,
  );


  function updateField<K extends keyof CategoryFormValues>(
    key: K,
    value: CategoryFormValues[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
    setFormError(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = categoryFormSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof CategoryFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === 'string') {
          nextErrors[key as keyof CategoryFormValues] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    startTransition(async () => {
      const payload = {
        name: parsed.data.name,
        slug: parsed.data.slug,
        parentId: parsed.data.parentId,
        sortOrder: parsed.data.sortOrder,
        legacyEnum: parsed.data.legacyEnum,
      };

      const result = category
        ? await onSubmit(payload, category.id)
        : await onSubmit(payload);

      if (!result.ok) {
        const reason = result.error.reason;
        if (reason === TAXONOMY_SLUG_DUPLICATE_REASON) {
          setFieldErrors({ slug: result.error.message });
          return;
        }
        if (reason === TAXONOMY_CYCLE_REASON) {
          setFieldErrors({ parentId: result.error.message });
          return;
        }
        if (reason === TAXONOMY_HAS_DEPENDENCIES_REASON) {
          setFormError(result.error.message);
          return;
        }
        setFormError(result.error.message);
        return;
      }

      setStaleCount(result.data.staleCount);
      onSaved?.(result.data.staleCount);
      if (result.data.staleCount === 0) {
        onOpenChange(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? 'Editar categoria' : 'Nova categoria'}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Alterações na taxonomia podem marcar estabelecimentos para reindexação.'
              : 'Crie uma categoria raiz ou subcategoria vinculada a um pai.'}
          </DialogDescription>
          {scopeHint ? (
            <p className="text-xs font-medium text-muted-foreground">{scopeHint}</p>
          ) : null}
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          {formError ? (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          {staleCount > 0 ? (
            <TaxonomyStaleNotice staleCount={staleCount} />
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="category-name">Nome</Label>
            <Input
              id="category-name"
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
              className="min-h-[44px]"
            />
            {fieldErrors.name ? (
              <p className="text-sm text-destructive" role="alert">
                {fieldErrors.name}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="category-slug">Slug</Label>
            <Input
              id="category-slug"
              value={form.slug}
              onChange={(event) => updateField('slug', event.target.value)}
              aria-invalid={Boolean(fieldErrors.slug)}
              className="min-h-[44px] font-mono"
            />
            {fieldErrors.slug ? (
              <p className="text-sm text-destructive" role="alert">
                {fieldErrors.slug}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="category-parent">Categoria-pai</Label>
            <Select
              value={form.parentId ?? 'none'}
              onValueChange={(value) =>
                updateField('parentId', value === 'none' ? null : value)
              }
            >
              <SelectTrigger
                id="category-parent"
                className="min-h-[44px]"
                aria-invalid={Boolean(fieldErrors.parentId)}
              >
                <SelectValue placeholder="Nenhuma (categoria raiz)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhuma (categoria raiz)</SelectItem>
                {selectableParents.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.parentId ? `↳ ${option.name}` : option.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldErrors.parentId ? (
              <p className="text-sm text-destructive" role="alert">
                {fieldErrors.parentId}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="category-sort">Ordem</Label>
              <Input
                id="category-sort"
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(event) =>
                  updateField('sortOrder', Number(event.target.value))
                }
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category-legacy">Legacy enum (opcional)</Label>
              <Input
                id="category-legacy"
                value={form.legacyEnum ?? ''}
                onChange={(event) =>
                  updateField('legacyEnum', event.target.value || null)
                }
                className="min-h-[44px] font-mono"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              onClick={() => onOpenChange(false)}
            >
              {staleCount > 0 ? 'Fechar' : 'Cancelar'}
            </Button>
            <Button type="submit" className="min-h-[44px]" disabled={pending}>
              {pending ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TaxonomyCategoryFormDialog(
  props: TaxonomyCategoryFormDialogProps,
) {
  const { open, onOpenChange, category } = props;
  const contentKey = category?.id ?? 'new';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <TaxonomyCategoryFormDialogContent key={contentKey} {...props} />
      ) : null}
    </Dialog>
  );
}
