import { establishmentOwnerProfileFormSchema } from '~/features/establishment-owner/establishment-owner-profile-form.schema';

describe('establishmentOwnerProfileFormSchema', () => {
  it('accepts valid Brazilian phone with formatting', () => {
    const result = establishmentOwnerProfileFormSchema.safeParse({
      phone: '(14) 99999-8888',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.phone).toBe('14999998888');
    }
  });

  it('accepts 10-digit landline', () => {
    const result = establishmentOwnerProfileFormSchema.safeParse({
      phone: '(14) 3333-4444',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.phone).toBe('1433334444');
    }
  });

  it('rejects empty phone', () => {
    const result = establishmentOwnerProfileFormSchema.safeParse({
      phone: '',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid phone length', () => {
    const result = establishmentOwnerProfileFormSchema.safeParse({
      phone: '123',
    });
    expect(result.success).toBe(false);
  });
});
