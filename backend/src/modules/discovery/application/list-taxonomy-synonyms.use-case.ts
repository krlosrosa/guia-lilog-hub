import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type {
  ListSynonymsQuery,
  Paginated,
  SynonymRow,
} from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type ListTaxonomySynonymsInput = ListSynonymsQuery;
export type ListTaxonomySynonymsOutput = Paginated<SynonymRow>;

@Injectable()
export class ListTaxonomySynonymsUseCase extends AbstractUseCase<
  ListTaxonomySynonymsInput,
  ListTaxonomySynonymsOutput
> {
  constructor(private readonly taxonomyAdminRepository: TaxonomyAdminRepository) {
    super();
  }

  execute(input: ListTaxonomySynonymsInput): Promise<ListTaxonomySynonymsOutput> {
    return this.taxonomyAdminRepository.listSynonyms(input);
  }
}
