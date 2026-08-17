import { z } from 'zod';

export const fieldSourceSchema = z.enum(['AI', 'HUMAN']);

export const fieldSourcesMapSchema = z.record(z.string(), fieldSourceSchema);

export type FieldSource = z.infer<typeof fieldSourceSchema>;
export type FieldSourcesMap = z.infer<typeof fieldSourcesMapSchema>;
