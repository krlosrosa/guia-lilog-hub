import type {
  ExtractionContext,
  ExtractionResult,
} from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';

export abstract class CinemaProgrammingExtractorPort {
  abstract extract(context: ExtractionContext): Promise<ExtractionResult>;
}
