'use client';

import { useState, useTransition } from 'react';

import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { TaxonomyStaleNotice } from '~/features/taxonomy/components/taxonomy-stale-notice';
import {
  attributeFormSchema,
  type AttributeFormValues,
} from '~/features/taxonomy/schemas/attribute.schema';
import {
  TAXONOMY_SLUG_DUPLICATE_REASON,
  type AttributeDto,
  type AttributeMutationInput,
  type AttributeMutationResult,
  type CategoryDto,
  type SetAttributeCategoriesResult,
} from '~/features/taxonomy/taxonomy.types';
import type { ActionResult } from '~/lib/action-result';
import { cn } from '~/lib/utils';

type TaxonomyAttributeEditorProps = {
  attribute: AttributeDto | null;
  categories: CategoryDto[];
  onCancel: () => void;
  onSaved: (staleCount?: number) => void;
  onCreate?: (
    input: AttributeMutationInput,
  ) => Promise<ActionResult<AttributeMutationResult>>;
  onUpdate?: (
    id: string,
    input: AttributeMutationInput,
  ) => Promise<ActionResult<AttributeMutationResult>>;
  onSetCategories?: (
    attributeId: string,
    categoryIds: string[],
  ) => Promise<ActionResult<SetAttributeCategoriesResult>>;
};

const EMPTY_FORM: AttributeFormValues = {
  name: '',
  slug: '',
};

function TaxonomyAttributeEditorForm({
  attribute,
  categories,
  onCancel,
  onSaved,
  onCreate,
  onUpdate,
  onSetCategories,
}: TaxonomyAttributeEditorProps) {
  const isCreate = !attribute;
  const [form, setForm] = useState<AttributeFormValues>(() =>
    attribute ? { name: attribute.name, slug: attribute.slug } : EMPTY_FORM,
  );
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(() =>
    attribute?.linkedCategories?.map((item) => item.id) ?? [],
  );
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof AttributeFormValues, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [staleCount, setStaleCount] = useState(0);
  const [pending, startTransition] = useTransition();

  function toggleCategory(categoryId: string) {
    setSelectedCategoryIds((current) =>
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId],
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = attributeFormSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof AttributeFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === 'string') {
          nextErrors[key as keyof AttributeFormValues] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    startTransition(async () => {
      const saveMutation = attribute
        ? onUpdate?.(attribute.id, parsed.data)
        : onCreate?.(parsed.data);

      if (!saveMutation) {
        setFormError('Operação de salvamento não configurada.');
        return;
      }

      const mutation = await saveMutation;

      if (!mutation.ok) {
        if (mutation.error.reason === TAXONOMY_SLUG_DUPLICATE_REASON) {
          setFieldErrors({ slug: mutation.error.message });
          return;
        }
        setFormError(mutation.error.message);
        return;
      }

      const attributeId = mutation.data.attribute.id;
      if (onSetCategories) {
        const links = await onSetCategories(attributeId, selectedCategoryIds);

        if (!links.ok) {
          setFormError(links.error.message);
          return;
        }

        const totalStale = mutation.data.staleCount + links.data.staleCount;
        setStaleCount(totalStale);
        if (totalStale === 0) {
          onSaved(totalStale);
        }
        return;
      }

      setStaleCount(mutation.data.staleCount);
      if (mutation.data.staleCount === 0) {
        onSaved(mutation.data.staleCount);
      }
    });
  }

  if (!attribute && !isCreate) {
    return null;
  }

  return (
    <section
      className="card-elevated rounded-xl border border-border/80 bg-card p-6"
      aria-labelledby="attribute-editor-title"
    >
      <h2 id="attribute-editor-title" className="text-lg font-semibold">
        {isCreate ? 'Novo atributo' : `Editar atributo — ${attribute?.name}`}
      </h2>

      <form className="mt-4 space-y-4" onSubmit={handleSubmit} noValidate>
        {formError ? (
          <Alert variant="destructive">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}

        {staleCount > 0 ? <TaxonomyStaleNotice staleCount={staleCount} /> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="attribute-name">Nome</Label>
            <Input
              id="attribute-name"
              value={form.name}
              onChange={(event) => {
                setForm((current) => ({ ...current, name: event.target.value }));
                setFieldErrors((current) => ({ ...current, name: undefined }));
              }}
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
            <Label htmlFor="attribute-slug">Slug</Label>
            <Input
              id="attribute-slug"
              value={form.slug}
              onChange={(event) => {
                setForm((current) => ({ ...current, slug: event.target.value }));
                setFieldErrors((current) => ({ ...current, slug: undefined }));
              }}
              aria-invalid={Boolean(fieldErrors.slug)}
              className="min-h-[44px] font-mono"
            />
            {fieldErrors.slug ? (
              <p className="text-sm text-destructive" role="alert">
                {fieldErrors.slug}
              </p>
            ) : null}
          </div>
        </div>

        <fieldset>
          <legend className="text-sm font-medium">Vincular às categorias</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {categories
              .filter((category) => category.isActive)
              .map((category) => {
                const checked = selectedCategoryIds.includes(category.id);
                return (
                  <label
                    key={category.id}
                    className={cn(
                      'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors',
                      checked
                        ? 'border-primary/30 bg-primary/5'
                        : 'border-border bg-background',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(category.id)}
                    />
                    {category.parentId ? `↳ ${category.name}` : category.name}
                  </label>
                );
              })}
          </div>
        </fieldset>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="min-h-[44px]" disabled={pending}>
            {pending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            onClick={onCancel}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </section>
  );
}

export function TaxonomyAttributeEditor(
  props: TaxonomyAttributeEditorProps,
) {
  const editorKey = props.attribute?.id ?? 'create';
  return <TaxonomyAttributeEditorForm key={editorKey} {...props} />;
}
