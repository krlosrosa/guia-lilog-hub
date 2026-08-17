import { z } from 'zod';

export const catalogItemFormSchema = z.object({
  type: z.enum(['MODULE', 'SERVICE']),
  name: z
    .string()
    .trim()
    .min(2, 'Informe um nome com pelo menos 2 caracteres.')
    .max(255, 'O nome deve ter no máximo 255 caracteres.'),
  description: z
    .string()
    .trim()
    .max(1000, 'A descrição deve ter no máximo 1000 caracteres.')
    .optional()
    .or(z.literal('')),
  price: z.coerce
    .number({ message: 'Informe um preço válido.' })
    .min(0, 'O preço não pode ser negativo.')
    .max(999_999.99, 'O preço excede o limite permitido.'),
});

export const cityPriceFormSchema = z.object({
  monthlyPrice: z.coerce
    .number({ message: 'Informe um preço válido.' })
    .min(0, 'O preço não pode ser negativo.')
    .max(999_999.99, 'O preço excede o limite permitido.'),
});

export type CatalogItemFormValues = z.infer<typeof catalogItemFormSchema>;
export type CityPriceFormValues = z.infer<typeof cityPriceFormSchema>;
