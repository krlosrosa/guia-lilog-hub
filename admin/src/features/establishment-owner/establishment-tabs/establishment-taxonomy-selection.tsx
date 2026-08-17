'use client';

import { useMemo } from 'react';

import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import type {
  AttributeOption,
  EstablishmentTaxonomyOptions,
} from '~/features/establishment-owner/establishment.types';
import { cn } from '~/lib/utils';

import {
  filterAttributesForSelection,
  filterCompatibleAttributeIds,
  listRootCategories,
  listSubcategories,
  rootHasSubcategories,
} from './establishment-taxonomy.helpers';

type EstablishmentTaxonomySelectionProps = {
  options: EstablishmentTaxonomyOptions;
  categoryId: string;
  subcategoryId: string | null;
  attributeIds: string[];
  onCategoryChange: (categoryId: string) => void;
  onSubcategoryChange: (subcategoryId: string | null) => void;
  onAttributeIdsChange: (attributeIds: string[]) => void;
  disabled?: boolean;
  categoryError?: string;
  subcategoryError?: string;
  formErrorId?: string;
};

export function EstablishmentTaxonomySelection({
  options,
  categoryId,
  subcategoryId,
  attributeIds,
  onCategoryChange,
  onSubcategoryChange,
  onAttributeIdsChange,
  disabled = false,
  categoryError,
  subcategoryError,
  formErrorId,
}: EstablishmentTaxonomySelectionProps) {
  const rootCategories = useMemo(
    () => listRootCategories(options.categories),
    [options.categories],
  );

  const subcategories = useMemo(
    () => (categoryId ? listSubcategories(options.categories, categoryId) : []),
    [options.categories, categoryId],
  );

  const showSubcategorySelect =
    categoryId.length > 0 && rootHasSubcategories(options.categories, categoryId);

  const availableAttributes = useMemo(
    () =>
      categoryId
        ? filterAttributesForSelection(
            options.attributes,
            categoryId,
            subcategoryId,
          )
        : [],
    [options.attributes, categoryId, subcategoryId],
  );

  const handleCategoryChange = (nextCategoryId: string) => {
    onCategoryChange(nextCategoryId);
    onSubcategoryChange(null);
    onAttributeIdsChange([]);
  };

  const handleSubcategoryChange = (nextSubcategoryId: string) => {
    onSubcategoryChange(nextSubcategoryId);
    const nextAttributes = filterAttributesForSelection(
      options.attributes,
      categoryId,
      nextSubcategoryId,
    );
    onAttributeIdsChange(
      filterCompatibleAttributeIds(attributeIds, nextAttributes),
    );
  };

  const toggleAttribute = (attribute: AttributeOption, checked: boolean) => {
    if (checked) {
      onAttributeIdsChange([...attributeIds, attribute.id]);
      return;
    }

    onAttributeIdsChange(attributeIds.filter((id) => id !== attribute.id));
  };

  if (rootCategories.length === 0) {
    return (
      <div
        className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground"
        data-testid="establishment-taxonomy-empty"
      >
        Nenhuma categoria está disponível na sua cidade no momento. Entre em
        contato com o franqueado para configurar a taxonomia local.
      </div>
    );
  }

  const categoryDescribedBy = [
    categoryError ? 'profile-category-error' : null,
    !categoryError && formErrorId ? formErrorId : null,
  ]
    .filter(Boolean)
    .join(' ') || undefined;

  const subcategoryDescribedBy = [
    subcategoryError ? 'profile-subcategory-error' : null,
    !subcategoryError && formErrorId ? formErrorId : null,
  ]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <div className="space-y-4" data-testid="establishment-taxonomy-selection">
      <input type="hidden" name="categoryId" value={categoryId} />
      <input
        type="hidden"
        name="subcategoryId"
        value={subcategoryId ?? ''}
      />
      {attributeIds.map((attributeId) => (
        <input
          key={attributeId}
          type="hidden"
          name="attributeIds"
          value={attributeId}
        />
      ))}

      <div className="space-y-2">
        <Label htmlFor="establishment-category-root">
          Categoria{' '}
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        </Label>
        <Select
          value={categoryId || undefined}
          onValueChange={handleCategoryChange}
          disabled={disabled}
        >
          <SelectTrigger
            id="establishment-category-root"
            className="min-h-[44px] max-w-md"
            aria-invalid={categoryError ? true : undefined}
            aria-describedby={categoryDescribedBy}
          >
            <SelectValue placeholder="Selecione…" />
          </SelectTrigger>
          <SelectContent>
            {rootCategories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {categoryError ? (
          <p
            id="profile-category-error"
            className="text-sm text-destructive"
            role="alert"
          >
            {categoryError}
          </p>
        ) : null}
      </div>

      {showSubcategorySelect ? (
        <div className="space-y-2">
          <Label htmlFor="establishment-category-sub">
            Subcategoria{' '}
            <span className="text-destructive" aria-hidden="true">
              *
            </span>
          </Label>
          <Select
            value={subcategoryId ?? undefined}
            onValueChange={handleSubcategoryChange}
            disabled={disabled}
          >
            <SelectTrigger
              id="establishment-category-sub"
              className="min-h-[44px] max-w-md"
              aria-invalid={subcategoryError ? true : undefined}
              aria-describedby={subcategoryDescribedBy}
            >
              <SelectValue placeholder="Selecione…" />
            </SelectTrigger>
            <SelectContent>
              {subcategories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {subcategoryError ? (
            <p
              id="profile-subcategory-error"
              className="text-sm text-destructive"
              role="alert"
            >
              {subcategoryError}
            </p>
          ) : null}
        </div>
      ) : null}

      {categoryId && availableAttributes.length > 0 ? (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-foreground">
            Atributos{' '}
            <span className="font-normal text-muted-foreground">(opcional)</span>
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {availableAttributes.map((attribute) => {
              const checkboxId = `establishment-attribute-${attribute.id}`;
              const checked = attributeIds.includes(attribute.id);

              return (
                <div
                  key={attribute.id}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border border-border px-3 py-2.5',
                    checked && 'border-primary/40 bg-primary/5',
                  )}
                >
                  <input
                    id={checkboxId}
                    type="checkbox"
                    className="h-4 w-4 rounded border-input text-primary focus-visible:ring-2 focus-visible:ring-ring"
                    checked={checked}
                    disabled={disabled}
                    onChange={(event) =>
                      toggleAttribute(attribute, event.target.checked)
                    }
                  />
                  <Label htmlFor={checkboxId} className="text-sm font-normal">
                    {attribute.name}
                  </Label>
                </div>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {categoryId && availableAttributes.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Não há atributos opcionais vinculados a esta categoria.
        </p>
      ) : null}
    </div>
  );
}
