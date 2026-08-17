import { z } from 'zod';

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

function hasAtMostTwoDecimalPlaces(value: number): boolean {
  return Number.isFinite(value) && Math.round(value * 100) === value * 100;
}

function parseCommissionRate(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().replace(',', '.');
    if (normalized.length === 0) {
      return Number.NaN;
    }
    return Number(normalized);
  }
  return Number.NaN;
}

const commissionRateNumberSchema = z
  .number()
  .min(0, 'A comissão deve ser no mínimo 0%')
  .max(100, 'A comissão deve ser no máximo 100%')
  .refine(hasAtMostTwoDecimalPlaces, {
    message: 'Use no máximo 2 casas decimais',
  });

export const commissionRateSchema = z
  .union([z.string(), z.number()])
  .transform(parseCommissionRate)
  .pipe(commissionRateNumberSchema);

export const franchiseeCreateFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe o nome completo')
    .max(255, 'O nome deve ter no máximo 255 caracteres'),
  email: z
    .string()
    .trim()
    .min(1, 'Informe o e-mail')
    .email('Informe um e-mail válido')
    .max(255, 'O e-mail deve ter no máximo 255 caracteres'),
  phone: z
    .string()
    .trim()
    .min(1, 'Informe o telefone')
    .transform(normalizePhoneDigits)
    .refine((digits) => digits.length >= 10 && digits.length <= 11, {
      message: 'Informe um telefone com 10 ou 11 dígitos',
    }),
  commissionRate: commissionRateSchema,
  cityId: z.string().uuid('Selecione uma cidade'),
});

export type FranchiseeCreateFormValues = z.infer<
  typeof franchiseeCreateFormSchema
>;
