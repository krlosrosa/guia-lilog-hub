import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type {
  AttributeRow,
  ListAttributesQuery,
  Paginated,
} from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type ListTaxonomyAttributesInput = ListAttributesQuery;
export type ListTaxonomyAttributesOutput = Paginated<AttributeRow>;

@Injectable()
export class ListTaxonomyAttributesUseCase extends AbstractUseCase<
  ListTaxonomyAttributesInput,
  ListTaxonomyAttributesOutput
> {
  constructor(private readonly taxonomyAdminRepository: TaxonomyAdminRepository) {
    super();
  }

  execute(
    input: ListTaxonomyAttributesInput,
  ): Promise<ListTaxonomyAttributesOutput> {
    return this.taxonomyAdminRepository.listAttributes(input);
  }
}
