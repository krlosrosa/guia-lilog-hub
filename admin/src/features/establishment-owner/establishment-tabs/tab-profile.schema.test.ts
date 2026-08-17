import { describe, expect, it } from 'vitest';

import {
  createEstablishmentProfileFormSchema,
  establishmentProfileFormSchema,
} from './tab-profile.schema';

const ROOT_ID = '11111111-1111-4111-8111-111111111111';
const SUB_ID = '22222222-2222-4222-8222-222222222222';

const taxonomyOptions = {
  categories: [
    {
      id: ROOT_ID,
      name: 'Alimentação',
      slug: 'alimentacao',
      parentId: null,
      scope: 'GLOBAL' as const,
    },
    {
      id: SUB_ID,
      name: 'Padaria',
      slug: 'padaria',
      parentId: ROOT_ID,
      scope: 'LOCAL' as const,
    },
  ],
};

const validAddress = {
  cep: '17010-000',
  street: 'Rua José Bonifácio',
  number: '120',
  complement: 'Loja 2',
  neighborhood: 'Centro',
  addressCity: 'Bauru',
  addressState: 'SP',
};

describe('establishmentProfileFormSchema', () => {
  it('accepts valid profile fields with taxonomy ids', () => {
    const result = establishmentProfileFormSchema.safeParse({
      categoryId: ROOT_ID,
      subcategoryId: '',
      attributeIds: [],
      ...validAddress,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.complement).toBe('Loja 2');
      expect(result.data.subcategoryId).toBeNull();
    }
  });

  it('requires category and address fields', () => {
    const result = establishmentProfileFormSchema.safeParse({
      categoryId: '',
      subcategoryId: '',
      attributeIds: [],
      cep: '',
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      addressCity: '',
      addressState: '',
    });

    expect(result.success).toBe(false);
  });

  it('requires subcategory when root has children', () => {
    const schema = createEstablishmentProfileFormSchema(taxonomyOptions);
    const result = schema.safeParse({
      categoryId: ROOT_ID,
      subcategoryId: '',
      attributeIds: [],
      ...validAddress,
      complement: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === 'subcategoryId')).toBe(
        true,
      );
    }
  });

  it('accepts empty attributeIds array', () => {
    const schema = createEstablishmentProfileFormSchema(taxonomyOptions);
    const result = schema.safeParse({
      categoryId: ROOT_ID,
      subcategoryId: SUB_ID,
      attributeIds: [],
      ...validAddress,
      complement: '',
    });

    expect(result.success).toBe(true);
  });

  it('normalizes empty complement to null', () => {
    const result = establishmentProfileFormSchema.safeParse({
      categoryId: ROOT_ID,
      subcategoryId: '',
      attributeIds: [],
      ...validAddress,
      complement: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.complement).toBeNull();
    }
  });
});
