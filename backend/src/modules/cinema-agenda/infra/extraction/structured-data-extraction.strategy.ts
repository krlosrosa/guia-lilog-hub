import { Injectable } from '@nestjs/common';

import type {
  CinemaExtractionOutput,
  ExtractedProgramming,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import {
  CinemaExtractionStrategy,
  type ExtractionContext,
  type ExtractionLayer,
} from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';
import { ProgrammingResultValidator } from '~/modules/cinema-agenda/domain/extraction/programming-result-validator';
import { ProgrammingNormalizerService } from '~/modules/cinema-agenda/domain/programming-normalizer.service';
import {
  loadHtmlDocument,
  type HtmlDocument,
} from '~/modules/cinema-agenda/infra/extraction/html-document.util';
import { EmbeddedJsonReader } from '~/modules/cinema-agenda/infra/extraction/readers/embedded-json.reader';
import { JsonLdReader } from '~/modules/cinema-agenda/infra/extraction/readers/json-ld.reader';
import type { StructuredDataReader } from '~/modules/cinema-agenda/infra/extraction/readers/structured-data.reader';

const EMPTY_PROGRAMMING: ExtractedProgramming = { films: [] };

@Injectable()
export class StructuredDataExtractionStrategy extends CinemaExtractionStrategy {
  readonly layer: ExtractionLayer = 'STRUCTURED_DATA';

  private readonly readers: StructuredDataReader[];

  constructor(
    jsonLdReader: JsonLdReader,
    embeddedJsonReader: EmbeddedJsonReader,
    private readonly normalizer: ProgrammingNormalizerService,
    private readonly validator: ProgrammingResultValidator,
  ) {
    super();
    this.readers = [jsonLdReader, embeddedJsonReader];
  }

  supports(context: ExtractionContext): Promise<boolean> {
    return Promise.resolve(this.resolve(context) !== null);
  }

  extract(context: ExtractionContext): Promise<ExtractedProgramming> {
    return Promise.resolve(this.resolve(context) ?? EMPTY_PROGRAMMING);
  }

  // Runs the whole pipeline so `supports` only claims the page when the layer
  // can actually deliver a valid week — a page without structured programming
  // must cross the layer without noise.
  private resolve(context: ExtractionContext): ExtractedProgramming | null {
    const document = this.loadDocument(context.html);
    if (!document) {
      return null;
    }

    for (const reader of this.readers) {
      const extraction = this.readSafely(reader, document);
      if (!extraction) {
        continue;
      }

      const programming = this.normalizer.normalize(
        extraction,
        context.weekStart,
      );

      if (this.validator.validate(programming, context.weekStart).valid) {
        return programming;
      }
    }

    return null;
  }

  private loadDocument(html: string): HtmlDocument | null {
    try {
      return loadHtmlDocument(html);
    } catch {
      return null;
    }
  }

  private readSafely(
    reader: StructuredDataReader,
    document: HtmlDocument,
  ): CinemaExtractionOutput | null {
    try {
      return reader.read(document);
    } catch {
      return null;
    }
  }
}
