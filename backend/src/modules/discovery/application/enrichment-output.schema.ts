import { z } from 'zod';

export const enrichmentOutputSchema = z.object({
  services: z.array(z.string()).default([]),
  specialties: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
  attributeSlugs: z.array(z.string()).default([]),
  suggestedCategorySlug: z.string().nullable().default(null),
  confidence: z.enum(['LOW', 'MEDIUM', 'HIGH']),
});

export type EnrichmentOutput = z.infer<typeof enrichmentOutputSchema>;
