import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import type { IndexStatus } from '~/modules/discovery/domain/semantic-profile.types';

export type GetIndexStatusOutput = Record<IndexStatus, number>;

@Injectable()
export class GetIndexStatusUseCase extends AbstractUseCase<
  void,
  GetIndexStatusOutput
> {
  constructor(
    private readonly semanticIndexRepository: SemanticIndexRepository,
  ) {
    super();
  }

  async execute(): Promise<GetIndexStatusOutput> {
    return this.semanticIndexRepository.countByStatus();
  }
}
