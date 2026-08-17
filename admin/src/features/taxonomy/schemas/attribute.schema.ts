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

export const attributeFormSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do atributo').max(255),
  slug: slugSchema,
});

export type AttributeFormValues = z.infer<typeof attributeFormSchema>;
