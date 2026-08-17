import { z } from 'zod';

export const establishmentNameFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe o nome do estabelecimento')
    .max(255, 'O nome deve ter no máximo 255 caracteres'),
});

export type EstablishmentNameFormValues = z.infer<
  typeof establishmentNameFormSchema
>;
