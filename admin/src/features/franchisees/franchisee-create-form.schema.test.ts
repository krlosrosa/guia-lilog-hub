import { franchiseeCreateFormSchema } from '~/features/franchisees/franchisee-create-form.schema';

describe('franchiseeCreateFormSchema', () => {
  const validBase = {
    name: 'Marcos Silva',
    email: 'marcos.silva@franquia.com.br',
    phone: '(11) 98765-4321',
    commissionRate: 8.5,
    cityId: '11111111-1111-4111-8111-111111111111',
  };

  it('accepts valid franchisee data', () => {
    const result = franchiseeCreateFormSchema.safeParse(validBase);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.phone).toBe('11987654321');
      expect(result.data.commissionRate).toBe(8.5);
    }
  });

  it('normalizes phone digits', () => {
    const result = franchiseeCreateFormSchema.safeParse({
      ...validBase,
      phone: '11 98765-4321',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.phone).toBe('11987654321');
    }
  });

  it('rejects empty name', () => {
    const result = franchiseeCreateFormSchema.safeParse({
      ...validBase,
      name: 'A',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid email', () => {
    const result = franchiseeCreateFormSchema.safeParse({
      ...validBase,
      email: 'not-an-email',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid phone length', () => {
    const result = franchiseeCreateFormSchema.safeParse({
      ...validBase,
      phone: '123',
    });
    expect(result.success).toBe(false);
  });

  it('rejects commission below 0', () => {
    const result = franchiseeCreateFormSchema.safeParse({
      ...validBase,
      commissionRate: -1,
    });
    expect(result.success).toBe(false);
  });

  it('rejects commission above 100', () => {
    const result = franchiseeCreateFormSchema.safeParse({
      ...validBase,
      commissionRate: 100.1,
    });
    expect(result.success).toBe(false);
  });

  it('rejects commission with more than 2 decimal places', () => {
    const result = franchiseeCreateFormSchema.safeParse({
      ...validBase,
      commissionRate: 8.555,
    });
    expect(result.success).toBe(false);
  });

  it('accepts commission boundaries 0 and 100', () => {
    expect(
      franchiseeCreateFormSchema.safeParse({
        ...validBase,
        commissionRate: 0,
      }).success,
    ).toBe(true);
    expect(
      franchiseeCreateFormSchema.safeParse({
        ...validBase,
        commissionRate: 100,
      }).success,
    ).toBe(true);
  });

  it('rejects invalid city id', () => {
    const result = franchiseeCreateFormSchema.safeParse({
      ...validBase,
      cityId: 'invalid',
    });
    expect(result.success).toBe(false);
  });
});
