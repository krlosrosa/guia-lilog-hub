import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import type { ListCategoriesQuery, Paginated, CategoryRow } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type ListTaxonomyCategoriesInput = ListCategoriesQuery;
export type ListTaxonomyCategoriesOutput = Paginated<CategoryRow>;

@Injectable()
export class ListTaxonomyCategoriesUseCase extends AbstractUseCase<
  ListTaxonomyCategoriesInput,
  ListTaxonomyCategoriesOutput
> {
  constructor(private readonly taxonomyAdminRepository: TaxonomyAdminRepository) {
    super();
  }

  execute(input: ListTaxonomyCategoriesInput): Promise<ListTaxonomyCategoriesOutput> {
    return this.taxonomyAdminRepository.listCategories(input);
  }
}
