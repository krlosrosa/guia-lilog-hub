import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  MarketingAgentRepository,
  MarketingAgentVersionRepository,
  type MarketingAgentRecord,
} from '~/modules/marketing/domain/marketing-agent-repository.port';
import { MarketingGlobalInstructionRepository } from '~/modules/marketing/domain/marketing-global-instruction-repository.port';
import { MARKETING_AGENT_NOT_FOUND_REASON } from '~/modules/marketing/domain/marketing-reason-codes';
import {
  interviewPolicySchema,
  type AgentOutputSchemaMeta,
  type InterviewPolicy,
} from '~/modules/marketing/domain/marketing.types';

export type UpsertAgentInput = {
  id?: string;
  key: string;
  displayName: string;
  description: string;
  icon: string;
  sortOrder: number;
  isActive?: boolean;
};

export type UpsertAgentOutput = { success: true; agent: MarketingAgentRecord };

@Injectable()
export class UpsertAgentUseCase extends AbstractUseCase<
  UpsertAgentInput,
  UpsertAgentOutput
> {
  constructor(private readonly agentRepository: MarketingAgentRepository) {
    super();
  }

  async execute(input: UpsertAgentInput): Promise<UpsertAgentOutput> {
    const agent = await this.agentRepository.save({
      id: input.id,
      key: input.key,
      displayName: input.displayName,
      description: input.description,
      icon: input.icon,
      sortOrder: input.sortOrder,
      isActive: input.isActive ?? true,
    });

    return { success: true, agent };
  }
}

export type ToggleAgentStatusInput = {
  id: string;
  isActive: boolean;
};

export type ToggleAgentStatusOutput = { success: true };

@Injectable()
export class ToggleAgentStatusUseCase extends AbstractUseCase<
  ToggleAgentStatusInput,
  ToggleAgentStatusOutput
> {
  constructor(private readonly agentRepository: MarketingAgentRepository) {
    super();
  }

  async execute(input: ToggleAgentStatusInput): Promise<ToggleAgentStatusOutput> {
    await this.agentRepository.setActive(input.id, input.isActive);
    return { success: true };
  }
}

export type ReorderAgentsInput = {
  items: Array<{ id: string; sortOrder: number }>;
};

export type ReorderAgentsOutput = { success: true };

@Injectable()
export class ReorderAgentsUseCase extends AbstractUseCase<
  ReorderAgentsInput,
  ReorderAgentsOutput
> {
  constructor(private readonly agentRepository: MarketingAgentRepository) {
    super();
  }

  async execute(input: ReorderAgentsInput): Promise<ReorderAgentsOutput> {
    await this.agentRepository.updateSortOrders(input.items);
    return { success: true };
  }
}

export type PublishAgentVersionInput = {
  agentId: string;
  instructions: string;
  interviewPolicy: InterviewPolicy;
  outputSchema: AgentOutputSchemaMeta;
  activate?: boolean;
};

export type PublishAgentVersionOutput =
  | {
      success: true;
      versionId: string;
      version: number;
    }
  | { success: false; reason: typeof MARKETING_AGENT_NOT_FOUND_REASON };

@Injectable()
export class PublishAgentVersionUseCase extends AbstractUseCase<
  PublishAgentVersionInput,
  PublishAgentVersionOutput
> {
  constructor(
    private readonly agentRepository: MarketingAgentRepository,
    private readonly agentVersionRepository: MarketingAgentVersionRepository,
  ) {
    super();
  }

  async execute(
    input: PublishAgentVersionInput,
  ): Promise<PublishAgentVersionOutput> {
    interviewPolicySchema.parse(input.interviewPolicy);

    const agent = await this.agentRepository.findById(input.agentId);
    if (!agent) {
      return { success: false, reason: MARKETING_AGENT_NOT_FOUND_REASON };
    }

    const versionNumber =
      await this.agentVersionRepository.getNextVersionNumber(input.agentId);

    const shouldActivate = input.activate ?? true;

    if (shouldActivate) {
      await this.agentVersionRepository.deactivateAllForAgent(input.agentId);
    }

    const version = await this.agentVersionRepository.create({
      agentId: input.agentId,
      version: versionNumber,
      instructions: input.instructions,
      interviewPolicy: input.interviewPolicy,
      outputSchema: input.outputSchema,
      isActive: shouldActivate,
    });

    return {
      success: true,
      versionId: version.id,
      version: version.version,
    };
  }
}

export type UpsertGlobalInstructionsInput = {
  content: string;
};

export type UpsertGlobalInstructionsOutput = {
  success: true;
  version: number;
};

@Injectable()
export class UpsertGlobalInstructionsUseCase extends AbstractUseCase<
  UpsertGlobalInstructionsInput,
  UpsertGlobalInstructionsOutput
> {
  constructor(
    private readonly globalInstructionRepository: MarketingGlobalInstructionRepository,
  ) {
    super();
  }

  async execute(
    input: UpsertGlobalInstructionsInput,
  ): Promise<UpsertGlobalInstructionsOutput> {
    await this.globalInstructionRepository.deactivateAll();

    const versionNumber =
      await this.globalInstructionRepository.getNextVersionNumber();

    const record = await this.globalInstructionRepository.create({
      version: versionNumber,
      content: input.content,
      isActive: true,
    });

    return { success: true, version: record.version };
  }
}

export type ListAllAgentsOutput = {
  success: true;
  agents: MarketingAgentRecord[];
};

@Injectable()
export class ListAllAgentsUseCase extends AbstractUseCase<
  void,
  ListAllAgentsOutput
> {
  constructor(private readonly agentRepository: MarketingAgentRepository) {
    super();
  }

  async execute(): Promise<ListAllAgentsOutput> {
    const agents = await this.agentRepository.listAll();
    return { success: true, agents };
  }
}
