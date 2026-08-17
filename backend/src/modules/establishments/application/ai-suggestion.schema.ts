import { z } from 'zod';

export const descriptionSuggestionSchema = z.object({
  description: z.string().trim().min(1).max(300),
});

const intervalSchema = z.object({
  open: z.string(),
  close: z.string(),
});

// Formato voltado ao structured output do OpenAI (modo strict): todas as chaves
// obrigatórias, sem `union`/`optional`. Cada dia traz `closed` + `intervals`;
// a conversão para o formato do domínio (`{ closed: true }` | `{ intervals }`)
// acontece no use case.
const daySchema = z.object({
  closed: z.boolean(),
  intervals: z.array(intervalSchema),
});

export const hoursSuggestionSchema = z.object({
  monday: daySchema,
  tuesday: daySchema,
  wednesday: daySchema,
  thursday: daySchema,
  friday: daySchema,
  saturday: daySchema,
  sunday: daySchema,
});

export const taxonomySuggestionSchema = z.object({
  categorySlug: z.string().nullable(),
  subcategorySlug: z.string().nullable(),
  attributeSlugs: z.array(z.string()),
});

export type ResolvedTaxonomySuggestion = {
  categoryId: string | null;
  categoryName: string | null;
  subcategoryId: string | null;
  subcategoryName: string | null;
  attributes: Array<{ id: string; name: string }>;
};
