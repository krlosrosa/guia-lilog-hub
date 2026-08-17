import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { CinemaCollectionQuotaService } from '~/modules/cinema-agenda/application/services/cinema-collection-quota.service';
import { CinemaProgrammingExtractorPort } from '~/modules/cinema-agenda/domain/cinema-programming-extractor.port';
import {
  CinemaExtractionStrategy,
  EXTRACTION_LAYERS,
  isExtractionLayer,
  type ExtractionContext,
  type ExtractionLayer,
  type ExtractionResult,
} from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';
import {
  CollectionQuotaExceededDuringRunError,
  ProgrammingExtractionFailedError,
} from '~/modules/cinema-agenda/domain/extraction/programming-extraction.error';
import {
  PROGRAMMING_VALIDATION_NO_FILMS,
  ProgrammingResultValidator,
  type ProgrammingValidationReason,
} from '~/modules/cinema-agenda/domain/extraction/programming-result-validator';
import { TemplateExtractionStrategy } from '~/modules/cinema-agenda/infra/extraction/template-extraction.strategy';

export const CINEMA_EXTRACTION_STRATEGIES = Symbol(
  'CINEMA_EXTRACTION_STRATEGIES',
);

@Injectable()
export class LayeredProgrammingExtractor extends CinemaProgrammingExtractorPort {
  private readonly logger = new Logger(LayeredProgrammingExtractor.name);

  constructor(
    @Inject(CINEMA_EXTRACTION_STRATEGIES)
    private readonly strategies: CinemaExtractionStrategy[],
    private readonly validator: ProgrammingResultValidator,
    private readonly configService: ConfigService,
    private readonly quotaService: CinemaCollectionQuotaService,
  ) {
    super();
  }

  async extract(context: ExtractionContext): Promise<ExtractionResult> {
    const enabledLayers = this.getEnabledLayers();
    let lastError: unknown = null;
    let lastValidationReason: ProgrammingValidationReason | null = null;

    for (const strategy of this.strategies) {
      if (!this.shouldRun(strategy, context, enabledLayers)) {
        continue;
      }

      if (!(await this.supportsSafely(strategy, context))) {
        continue;
      }

      if (strategy.layer === 'LLM') {
        await this.ensureLlmQuota(context);
      }

      try {
        const programming = await strategy.extract(context);
        const validation = this.validator.validate(
          programming,
          context.weekStart,
        );

        if (validation.valid) {
          const templateVersion =
            strategy.layer === 'TEMPLATE' &&
            strategy instanceof TemplateExtractionStrategy
              ? await strategy.getActiveTemplateVersion(context.cinemaId)
              : null;

          return {
            programming,
            layer: strategy.layer,
            templateVersion,
          };
        }

        lastValidationReason = validation.reason;
        this.logger.warn(
          `Extraction layer ${strategy.layer} rejected for cinema ${context.cinemaId}: ${validation.reason}`,
        );
      } catch (error) {
        lastError = error;
        this.logger.warn(
          `Extraction layer ${strategy.layer} threw for cinema ${context.cinemaId}: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        );
      }
    }

    if (lastError) {
      throw lastError;
    }

    throw new ProgrammingExtractionFailedError(
      lastValidationReason ?? PROGRAMMING_VALIDATION_NO_FILMS,
    );
  }

  private shouldRun(
    strategy: CinemaExtractionStrategy,
    context: ExtractionContext,
    enabledLayers: ReadonlySet<ExtractionLayer>,
  ): boolean {
    if (!enabledLayers.has(strategy.layer)) {
      return false;
    }

    return !context.forceLlm || strategy.layer === 'LLM';
  }

  private async ensureLlmQuota(context: ExtractionContext): Promise<void> {
    if (context.quotaPreDebited) {
      return;
    }

    const quotaCheck = await this.quotaService.checkAndIncrement(context.cityId);
    if (!quotaCheck.allowed) {
      throw new CollectionQuotaExceededDuringRunError();
    }
  }

  private async supportsSafely(
    strategy: CinemaExtractionStrategy,
    context: ExtractionContext,
  ): Promise<boolean> {
    try {
      return await strategy.supports(context);
    } catch (error) {
      this.logger.warn(
        `Extraction layer ${strategy.layer} failed the support check: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      return false;
    }
  }

  private getEnabledLayers(): ReadonlySet<ExtractionLayer> {
    const raw = this.configService.get<string>('CINEMA_EXTRACTION_LAYERS', '');
    const configured = raw
      .split(',')
      .map((layer) => layer.trim().toUpperCase())
      .filter(isExtractionLayer);

    return new Set(configured.length > 0 ? configured : EXTRACTION_LAYERS);
  }
}
