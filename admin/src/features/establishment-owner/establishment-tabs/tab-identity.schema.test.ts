import { describe, expect, it } from 'vitest';

import { establishmentIdentityFormSchema } from './tab-identity.schema';

describe('establishmentIdentityFormSchema', () => {
  it('accepts valid identity fields', () => {
    const result = establishmentIdentityFormSchema.safeParse({
      name: '  Padaria Nova  ',
      slug: 'Padaria-Nova',
      description: 'Pão artesanal',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe('Padaria Nova');
      expect(result.data.slug).toBe('padaria-nova');
      expect(result.data.description).toBe('Pão artesanal');
    }
  });

  it('allows empty slug and description', () => {
    const result = establishmentIdentityFormSchema.safeParse({
      name: 'Padaria Nova',
      slug: '',
      description: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.slug).toBeUndefined();
      expect(result.data.description).toBeNull();
    }
  });

  it('rejects invalid slug format', () => {
    const result = establishmentIdentityFormSchema.safeParse({
      name: 'Padaria Nova',
      slug: 'slug inválido',
      description: '',
    });

    expect(result.success).toBe(false);
  });

  it('rejects description longer than 300 chars', () => {
    const result = establishmentIdentityFormSchema.safeParse({
      name: 'Padaria Nova',
      slug: 'padaria',
      description: 'x'.repeat(301),
    });

    expect(result.success).toBe(false);
  });
});
