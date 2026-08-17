import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import {
  MarketingAgentRepository,
  type MarketingAgentListItem,
} from '~/modules/marketing/domain/marketing-agent-repository.port';

export type ListMarketingAgentsInput = { userId: string };

export type ListMarketingAgentsOutput =
  | { success: true; agents: MarketingAgentListItem[] }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON };

@Injectable()
export class ListMarketingAgentsUseCase extends AbstractUseCase<
  ListMarketingAgentsInput,
  ListMarketingAgentsOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly agentRepository: MarketingAgentRepository,
  ) {
    super();
  }

  async execute(
    input: ListMarketingAgentsInput,
  ): Promise<ListMarketingAgentsOutput> {
    const franchisee = await this.franchiseeRepository.findByUserId(
      input.userId,
    );

    if (!franchisee) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    const agents = await this.agentRepository.listActive();
    return { success: true, agents };
  }
}
