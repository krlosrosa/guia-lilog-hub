import { describe, expect, it } from 'vitest';

import { establishmentContactFormSchema } from './tab-contact.schema';

describe('establishmentContactFormSchema', () => {
  it('requires phone and normalizes digits', () => {
    const result = establishmentContactFormSchema.safeParse({
      phone: '(14) 3234-5678',
      whatsapp: '',
      email: '',
      instagramOrSite: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.phone).toBe('1432345678');
      expect(result.data.whatsapp).toBeNull();
    }
  });

  it('rejects invalid email', () => {
    const result = establishmentContactFormSchema.safeParse({
      phone: '14999998888',
      whatsapp: '',
      email: 'invalid',
      instagramOrSite: '',
    });

    expect(result.success).toBe(false);
  });
});
