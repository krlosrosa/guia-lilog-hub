import { z } from 'zod';

import { commissionRateSchema } from '~/features/franchisees/franchisee-create-form.schema';

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export const franchiseeEditFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe o nome completo')
    .max(255, 'O nome deve ter no máximo 255 caracteres'),
  phone: z
    .string()
    .trim()
    .min(1, 'Informe o telefone')
    .transform(normalizePhoneDigits)
    .refine((digits) => digits.length >= 10 && digits.length <= 11, {
      message: 'Informe um telefone com 10 ou 11 dígitos',
    }),
  commissionRate: commissionRateSchema,
});

export type FranchiseeEditFormValues = z.infer<typeof franchiseeEditFormSchema>;
