import { Injectable } from '@nestjs/common';

import type { ExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import {
  CinemaExtractionStrategy,
  type ExtractionContext,
  type ExtractionLayer,
} from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';
import { SiteAdapterRegistry } from '~/modules/cinema-agenda/infra/extraction/site-adapters/site-adapter.registry';

@Injectable()
export class SiteAdapterExtractionStrategy extends CinemaExtractionStrategy {
  readonly layer: ExtractionLayer = 'SITE_ADAPTER';

  constructor(private readonly registry: SiteAdapterRegistry) {
    super();
  }

  supports(context: ExtractionContext): Promise<boolean> {
    return Promise.resolve(this.registry.resolve(context.sourceUrl) !== null);
  }

  async extract(context: ExtractionContext): Promise<ExtractedProgramming> {
    const adapter = this.registry.resolve(context.sourceUrl);
    if (!adapter) {
      return { films: [] };
    }

    return adapter.extract(context);
  }
}
