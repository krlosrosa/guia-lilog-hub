import { cityFormSchema } from '~/features/cities/city-form.schema';

describe('cityFormSchema', () => {
  it('accepts valid name, UF, slug and optional hostname', () => {
    const result = cityFormSchema.safeParse({
      name: 'Campinas',
      stateCode: 'sp',
      slug: 'campinas-sp',
      hostname: 'campinas.guia.com.br',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.stateCode).toBe('SP');
      expect(result.data.slug).toBe('campinas-sp');
      expect(result.data.hostname).toBe('campinas.guia.com.br');
    }
  });

  it('accepts empty optional hostname', () => {
    const result = cityFormSchema.safeParse({
      name: 'Campinas',
      stateCode: 'SP',
      slug: 'campinas-sp',
      hostname: '',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.hostname).toBe('');
    }
  });

  it('rejects empty name', () => {
    const result = cityFormSchema.safeParse({
      name: '',
      stateCode: 'SP',
      slug: 'campinas-sp',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid UF length', () => {
    const result = cityFormSchema.safeParse({
      name: 'Test',
      stateCode: 'S',
      slug: 'test-sp',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid slug format', () => {
    const result = cityFormSchema.safeParse({
      name: 'Test',
      stateCode: 'SP',
      slug: 'Invalid Slug',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid hostname format', () => {
    const result = cityFormSchema.safeParse({
      name: 'Test',
      stateCode: 'SP',
      slug: 'test-sp',
      hostname: 'not-a-domain',
    });
    expect(result.success).toBe(false);
  });
});
