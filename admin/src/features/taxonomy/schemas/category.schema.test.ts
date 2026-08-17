import { categoryFormSchema } from '~/features/taxonomy/schemas/category.schema';

describe('categoryFormSchema', () => {
  it('accepts valid category input', () => {
    const result = categoryFormSchema.safeParse({
      name: 'Barbearia',
      slug: 'barbearia',
      parentId: '',
      sortOrder: '2',
      legacyEnum: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.slug).toBe('barbearia');
      expect(result.data.parentId).toBeNull();
      expect(result.data.sortOrder).toBe(2);
    }
  });

  it('accepts null parentId for root category', () => {
    const result = categoryFormSchema.safeParse({
      name: 'Barbearia',
      slug: 'barbearia',
      parentId: null,
      sortOrder: 0,
      legacyEnum: null,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.parentId).toBeNull();
      expect(result.data.legacyEnum).toBeNull();
    }
  });

  it('rejects invalid slug format', () => {
    const result = categoryFormSchema.safeParse({
      name: 'X',
      slug: 'Slug Inválido',
      parentId: null,
      sortOrder: 0,
      legacyEnum: null,
    });

    expect(result.success).toBe(false);
  });
});
