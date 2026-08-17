import type {
  ListFranchiseeClientsQuery,
  PaginatedFranchiseeClientsResult,
} from '~/modules/billing/domain/franchisee-client.types';

export abstract class FranchiseeClientQueryRepository {
  abstract listByCities(
    query: ListFranchiseeClientsQuery,
  ): Promise<PaginatedFranchiseeClientsResult>;
}
