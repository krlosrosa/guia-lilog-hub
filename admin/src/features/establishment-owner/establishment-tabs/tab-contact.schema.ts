import { z } from 'zod';

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

function optionalPhoneField(label: string) {
  return z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : normalizePhoneDigits(value)))
    .refine((digits) => digits === null || (digits.length >= 10 && digits.length <= 11), {
      message: `${label} deve ter 10 ou 11 dígitos`,
    });
}

function optionalEmailField() {
  return z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .refine((value) => value === null || z.string().email().safeParse(value).success, {
      message: 'Informe um e-mail válido',
    });
}

function optionalTextField(maxLength: number) {
  return z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .refine((value) => value === null || value.length <= maxLength, {
      message: `Use no máximo ${maxLength} caracteres`,
    });
}

export const establishmentContactFormSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, 'Informe o telefone principal')
    .transform(normalizePhoneDigits)
    .refine((digits) => digits.length >= 10 && digits.length <= 11, {
      message: 'Informe um telefone com 10 ou 11 dígitos',
    }),
  whatsapp: optionalPhoneField('WhatsApp'),
  email: optionalEmailField(),
  instagramOrSite: optionalTextField(255),
});

export type EstablishmentContactFormValues = z.infer<
  typeof establishmentContactFormSchema
>;
