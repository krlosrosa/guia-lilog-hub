import { z } from 'zod';

export const synonymFormSchema = z.object({
  term: z
    .string()
    .trim()
    .min(1, 'Informe o termo')
    .max(128, 'O termo deve ter no máximo 128 caracteres'),
  kind: z.enum(['CATEGORY', 'ATTRIBUTE'], {
    message: 'Selecione o tipo de alvo',
  }),
  targetId: z.string().trim().min(1, 'Selecione o alvo'),
});

export type SynonymFormValues = z.infer<typeof synonymFormSchema>;
