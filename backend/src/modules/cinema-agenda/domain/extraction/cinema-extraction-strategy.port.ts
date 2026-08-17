import type { ExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';

export const EXTRACTION_LAYERS = [
  'STRUCTURED_DATA',
  'SITE_ADAPTER',
  'TEMPLATE',
  'LLM',
] as const;

export type ExtractionLayer = (typeof EXTRACTION_LAYERS)[number];

export function isExtractionLayer(value: string): value is ExtractionLayer {
  return (EXTRACTION_LAYERS as readonly string[]).includes(value);
}

export type ExtractionContext = {
  html: string;
  sourceUrl: string;
  weekStart: string;
  cinemaId: string;
  cityId: string;
  forceLlm: boolean;
  quotaPreDebited: boolean;
};

export type ExtractionResult = {
  programming: ExtractedProgramming;
  layer: ExtractionLayer;
  templateVersion?: number | null;
};

export abstract class CinemaExtractionStrategy {
  abstract readonly layer: ExtractionLayer;

  abstract supports(context: ExtractionContext): Promise<boolean>;

  abstract extract(context: ExtractionContext): Promise<ExtractedProgramming>;
}
