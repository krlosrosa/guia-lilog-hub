import { Injectable } from '@nestjs/common';

import { SemanticIndexJobEnqueuer } from '~/core/queue/semantic-index-job.enqueuer';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import { SemanticTextService } from '~/modules/discovery/domain/semantic-text.service';
import { TaxonomyRepository } from '~/modules/discovery/domain/taxonomy-repository.port';

@Injectable()
export class SemanticIndexTriggerService {
  constructor(
    private readonly taxonomyRepository: TaxonomyRepository,
    private readonly semanticIndexRepository: SemanticIndexRepository,
    private readonly semanticTextService: SemanticTextService,
    private readonly semanticIndexJobEnqueuer: SemanticIndexJobEnqueuer,
  ) {}

  async triggerIfSourceChanged(establishmentId: string): Promise<void> {
    try {
      const source = await this.taxonomyRepository.findEstablishmentSemanticSource(
        establishmentId,
      );

      if (!source) {
        return;
      }

      const nextSourceHash = this.semanticTextService.computeSourceHash({
        name: source.name,
        description: source.description,
        categorySlug: source.category.categorySlug,
        subcategorySlug: source.category.subcategorySlug,
        categoryName: source.category.categoryName,
        subcategoryName: source.category.subcategoryName,
      });

      const indexState = await this.semanticIndexRepository.findIndexState(
        establishmentId,
      );

      if (indexState?.sourceHash === nextSourceHash) {
        return;
      }

      await this.semanticIndexRepository.markStale(establishmentId);
      await this.semanticIndexJobEnqueuer.enqueue({ establishmentId });
    } catch {
      // Enqueue failures must not break establishment save.
    }
  }
}
