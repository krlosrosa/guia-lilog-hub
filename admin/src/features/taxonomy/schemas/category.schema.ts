import { z } from 'zod';

const slugSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .pipe(
    z
      .string()
      .min(2, 'Informe um slug com pelo menos 2 caracteres')
      .max(64, 'O slug deve ter no máximo 64 caracteres')
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message: 'Use apenas letras minúsculas, números e hífens',
      }),
  );

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da categoria').max(255),
  slug: slugSchema,
  parentId: z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) =>
      typeof value === 'string' && value.trim().length > 0 ? value.trim() : null,
    ),
  sortOrder: z.coerce
    .number()
    .int('A ordem deve ser um número inteiro')
    .min(0, 'A ordem não pode ser negativa')
    .optional()
    .default(0),
  legacyEnum: z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) =>
      typeof value === 'string' && value.trim().length > 0 ? value.trim() : null,
    ),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
