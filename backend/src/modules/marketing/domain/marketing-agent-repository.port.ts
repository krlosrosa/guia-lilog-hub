import type {
  AgentOutputSchemaMeta,
  InterviewPolicy,
} from '~/modules/marketing/domain/marketing.types';

export type MarketingAgentListItem = {
  id: string;
  key: string;
  displayName: string;
  description: string;
  icon: string;
  sortOrder: number;
};

export type MarketingAgentRecord = MarketingAgentListItem & {
  isActive: boolean;
  activeVersionId: string | null;
};

export type MarketingAgentVersionRecord = {
  id: string;
  agentId: string;
  version: number;
  instructions: string;
  interviewPolicy: InterviewPolicy;
  outputSchema: AgentOutputSchemaMeta;
  isActive: boolean;
};

export type SaveMarketingAgentInput = {
  id?: string;
  key: string;
  displayName: string;
  description: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
};

export abstract class MarketingAgentRepository {
  abstract listActive(): Promise<MarketingAgentListItem[]>;

  abstract findByKey(key: string): Promise<MarketingAgentRecord | null>;

  abstract findById(id: string): Promise<MarketingAgentRecord | null>;

  abstract listAll(): Promise<MarketingAgentRecord[]>;

  abstract save(input: SaveMarketingAgentInput): Promise<MarketingAgentRecord>;

  abstract updateSortOrders(
    updates: Array<{ id: string; sortOrder: number }>,
  ): Promise<void>;

  abstract setActive(id: string, isActive: boolean): Promise<void>;
}

export abstract class MarketingAgentVersionRepository {
  abstract findActiveByAgentId(
    agentId: string,
  ): Promise<MarketingAgentVersionRecord | null>;

  abstract findById(id: string): Promise<MarketingAgentVersionRecord | null>;

  abstract getNextVersionNumber(agentId: string): Promise<number>;

  abstract create(input: {
    agentId: string;
    version: number;
    instructions: string;
    interviewPolicy: InterviewPolicy;
    outputSchema: AgentOutputSchemaMeta;
    isActive: boolean;
  }): Promise<MarketingAgentVersionRecord>;

  abstract deactivateAllForAgent(agentId: string): Promise<void>;

  abstract activateVersion(versionId: string, agentId: string): Promise<void>;
}
