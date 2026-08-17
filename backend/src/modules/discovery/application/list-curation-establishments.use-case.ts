import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import type {
  CurationListRow,
  ListCurationQuery,
  Paginated,
} from '~/modules/discovery/domain/curation-repository.port';

export type ListCurationEstablishmentsInput = ListCurationQuery;
export type ListCurationEstablishmentsOutput = Paginated<CurationListRow>;

@Injectable()
export class ListCurationEstablishmentsUseCase extends AbstractUseCase<
  ListCurationEstablishmentsInput,
  ListCurationEstablishmentsOutput
> {
  constructor(private readonly curationRepository: CurationRepository) {
    super();
  }

  execute(
    input: ListCurationEstablishmentsInput,
  ): Promise<ListCurationEstablishmentsOutput> {
    return this.curationRepository.listForCuration(input);
  }
}
