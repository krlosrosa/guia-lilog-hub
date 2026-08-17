import { z } from 'zod';

export const establishmentIdentityFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe o nome do estabelecimento')
    .max(255, 'O nome deve ter no máximo 255 caracteres'),
  slug: z.preprocess(
    (raw) => {
      if (typeof raw !== 'string') {
        return undefined;
      }
      const trimmed = raw.trim();
      return trimmed.length === 0 ? undefined : trimmed.toLowerCase();
    },
    z
      .string()
      .min(2, 'O endereço na web deve ter pelo menos 2 caracteres')
      .max(120, 'O endereço na web deve ter no máximo 120 caracteres')
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message:
          'Use apenas letras minúsculas, números e hífens (ex.: padaria-nova)',
      })
      .optional(),
  ),
  description: z
    .string()
    .trim()
    .max(300, 'A descrição deve ter no máximo 300 caracteres')
    .transform((value) => (value.length === 0 ? null : value)),
});

export type EstablishmentIdentityFormValues = z.infer<
  typeof establishmentIdentityFormSchema
>;
