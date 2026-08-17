import { z } from 'zod';

export const TEMPLATE_TRANSFORMS = [
  'trim',
  'int',
  'time',
  'date',
  'price',
  'absoluteUrl',
] as const;

export type TemplateTransform = (typeof TEMPLATE_TRANSFORMS)[number];

export const MAX_TEMPLATE_DEFINITION_BYTES = 32_000;
export const MAX_TEMPLATE_SELECTOR_LENGTH = 512;
export const MAX_TEMPLATE_NODES_VISITED = 2_000;
export const MAX_TEMPLATE_EXECUTION_MS = 5_000;

const templateFieldSchema = z.object({
  selector: z.string().min(1).max(MAX_TEMPLATE_SELECTOR_LENGTH),
  attr: z.string().min(1).max(128).optional(),
  transform: z.enum(TEMPLATE_TRANSFORMS).optional(),
});

const templateContainerSchema = z.object({
  selector: z.string().min(1).max(MAX_TEMPLATE_SELECTOR_LENGTH),
});

const filmFieldsSchema = z.object({
  title: templateFieldSchema,
  synopsis: templateFieldSchema.optional(),
  durationMinutes: templateFieldSchema.optional(),
  ageRating: templateFieldSchema.optional(),
  ticketUrl: templateFieldSchema.optional(),
  posterUrl: templateFieldSchema.optional(),
});

const sessionFieldsSchema = z.object({
  startTime: templateFieldSchema,
  date: templateFieldSchema.optional(),
  room: templateFieldSchema.optional(),
  format: templateFieldSchema.optional(),
  priceFull: templateFieldSchema.optional(),
  priceHalf: templateFieldSchema.optional(),
});

export const extractionTemplateDefinitionSchema = z.object({
  schemaVersion: z.literal(1),
  dayContainer: templateContainerSchema
    .extend({
      date: templateFieldSchema,
    })
    .optional(),
  filmContainer: templateContainerSchema,
  film: filmFieldsSchema,
  sessionContainer: templateContainerSchema,
  session: sessionFieldsSchema,
});

export type TemplateField = z.infer<typeof templateFieldSchema>;

export type ExtractionTemplateDefinition = z.infer<
  typeof extractionTemplateDefinitionSchema
>;

export function parseExtractionTemplateDefinition(
  value: unknown,
): ExtractionTemplateDefinition {
  const serialized = JSON.stringify(value);
  if (serialized.length > MAX_TEMPLATE_DEFINITION_BYTES) {
    throw new Error('TEMPLATE_DEFINITION_TOO_LARGE');
  }

  return extractionTemplateDefinitionSchema.parse(value);
}
