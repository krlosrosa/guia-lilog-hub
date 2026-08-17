import { Injectable } from '@nestjs/common';

import type { ExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import {
  CinemaExtractionStrategy,
  type ExtractionContext,
  type ExtractionLayer,
} from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';
import { ExtractionTemplateInterpreter } from '~/modules/cinema-agenda/domain/extraction/extraction-template-interpreter';
import { ExtractionTemplateRepository } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import { ProgrammingNormalizerService } from '~/modules/cinema-agenda/domain/programming-normalizer.service';

const EMPTY_PROGRAMMING: ExtractedProgramming = { films: [] };

@Injectable()
export class TemplateExtractionStrategy extends CinemaExtractionStrategy {
  readonly layer: ExtractionLayer = 'TEMPLATE';

  constructor(
    private readonly templateRepository: ExtractionTemplateRepository,
    private readonly interpreter: ExtractionTemplateInterpreter,
    private readonly normalizer: ProgrammingNormalizerService,
  ) {
    super();
  }

  async supports(context: ExtractionContext): Promise<boolean> {
    const template = await this.templateRepository.findActiveByCinemaId(
      context.cinemaId,
    );
    return template !== null;
  }

  async extract(context: ExtractionContext): Promise<ExtractedProgramming> {
    const template = await this.templateRepository.findActiveByCinemaId(
      context.cinemaId,
    );
    if (!template) {
      return EMPTY_PROGRAMMING;
    }

    const raw = this.interpreter.interpret({
      html: context.html,
      definition: template.definition,
      weekStart: context.weekStart,
      sourceUrl: context.sourceUrl,
    });

    return this.normalizer.normalize(raw, context.weekStart);
  }

  async getActiveTemplateVersion(cinemaId: string): Promise<number | null> {
    const template = await this.templateRepository.findActiveByCinemaId(cinemaId);
    return template?.version ?? null;
  }
}
