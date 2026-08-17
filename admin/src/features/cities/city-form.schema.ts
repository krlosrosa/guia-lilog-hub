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

const hostnameSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .superRefine((value, ctx) => {
    if (value.length === 0) {
      return;
    }

    const isValid = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(
      value,
    );

    if (!isValid) {
      ctx.addIssue({
        code: 'custom',
        message: 'Informe um domínio válido',
      });
    }
  });

export const cityFormSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da cidade').max(255),
  stateCode: z
    .string()
    .trim()
    .length(2, 'Selecione a UF')
    .transform((value) => value.toUpperCase()),
  slug: slugSchema,
  hostname: hostnameSchema,
});

export type CityFormValues = z.infer<typeof cityFormSchema>;
