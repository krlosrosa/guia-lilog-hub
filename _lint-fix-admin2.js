const fs = require('fs');
const p = 'c:/Users/421931/Desktop/carlos/guia-comercial/admin/src/features/taxonomy/components/taxonomy-attribute-editor.tsx';
let t = fs.readFileSync(p, 'utf8');

t = t.replace('import { useEffect, useState, useTransition } from \'react\';', "import { useState, useTransition } from 'react';");
t = t.replace('export function TaxonomyAttributeEditor({', 'function TaxonomyAttributeEditorForm({');
t = t.replace(
  `  const [form, setForm] = useState<AttributeFormValues>(EMPTY_FORM);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof AttributeFormValues, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [staleCount, setStaleCount] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setFieldErrors({});
    setFormError(null);
    setStaleCount(0);
    if (attribute) {
      setForm({ name: attribute.name, slug: attribute.slug });
      setSelectedCategoryIds(
        attribute.linkedCategories?.map((item) => item.id) ?? [],
      );
    } else {
      setForm(EMPTY_FORM);
      setSelectedCategoryIds([]);
    }
  }, [attribute]);`,
  `  const [form, setForm] = useState<AttributeFormValues>(() =>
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
  const [pending, startTransition] = useTransition();`,
);

if (!t.includes('export function TaxonomyAttributeEditor')) {
  t += `\nexport function TaxonomyAttributeEditor(
  props: TaxonomyAttributeEditorProps,
) {
  const editorKey = props.attribute?.id ?? 'create';
  return <TaxonomyAttributeEditorForm key={editorKey} {...props} />;
}\n`;
}

fs.writeFileSync(p, t);

// taxonomy-category-form-dialog
const p2 = 'c:/Users/421931/Desktop/carlos/guia-comercial/admin/src/features/taxonomy/components/taxonomy-category-form-dialog.tsx';
let t2 = fs.readFileSync(p2, 'utf8');

t2 = t2.replace('import { useEffect, useMemo, useState, useTransition } from \'react\';', "import { useMemo, useState, useTransition } from 'react';");
t2 = t2.replace('export function TaxonomyCategoryFormDialog({', 'function TaxonomyCategoryFormDialogContent({');

t2 = t2.replace(
  `  const [form, setForm] = useState<CategoryFormValues>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof CategoryFormValues, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [staleCount, setStaleCount] = useState(0);
  const [pending, startTransition] = useTransition();`,
  `  const [form, setForm] = useState<CategoryFormValues>(() =>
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
  const [pending, startTransition] = useTransition();`,
);

t2 = t2.replace(
  `  useEffect(() => {
    if (!open) {
      return;
    }
    setFieldErrors({});
    setFormError(null);
    setStaleCount(0);
    if (category) {
      setForm({
        name: category.name,
        slug: category.slug,
        parentId: category.parentId,
        sortOrder: category.sortOrder,
        legacyEnum: category.legacyEnum,
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, category]);

  function updateField`,
  `  function updateField`,
);

const exportWrapper = `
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
`;

if (!t2.includes('export function TaxonomyCategoryFormDialog')) {
  t2 += exportWrapper;
}

fs.writeFileSync(p2, t2);

// add keys in views
for (const rel of [
  'features/taxonomy/components/taxonomy-attributes-view.tsx',
  'features/taxonomy-city/components/city-taxonomy-attributes-view.tsx',
]) {
  const fp = 'c:/Users/421931/Desktop/carlos/guia-comercial/admin/src/' + rel;
  let v = fs.readFileSync(fp, 'utf8');
  if (!v.includes('editorRemountKey')) {
    v = v.replace(
      '<TaxonomyAttributeEditor\n',
      '<TaxonomyAttributeEditor\n          key={editorMode === \'create\' ? \'create\' : selectedAttribute?.id ?? \'create\'}\n',
    );
    fs.writeFileSync(fp, v);
  }
}

console.log('taxonomy fixes done');
