import { z } from 'zod';

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export const establishmentOwnerProfileFormSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, 'Informe o telefone')
    .transform(normalizePhoneDigits)
    .refine((digits) => digits.length >= 10 && digits.length <= 11, {
      message: 'Informe um telefone com 10 ou 11 dígitos',
    }),
});

export type EstablishmentOwnerProfileFormValues = z.infer<
  typeof establishmentOwnerProfileFormSchema
>;
