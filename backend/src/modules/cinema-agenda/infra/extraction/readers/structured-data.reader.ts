import type { CinemaExtractionOutput } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import type { HtmlDocument } from '~/modules/cinema-agenda/infra/extraction/html-document.util';

export abstract class StructuredDataReader {
  abstract readonly name: string;

  // Returns null when the document carries no programming this reader understands.
  abstract read(document: HtmlDocument): CinemaExtractionOutput | null;
}
