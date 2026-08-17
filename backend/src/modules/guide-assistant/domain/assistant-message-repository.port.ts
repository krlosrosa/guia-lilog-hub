import type { PaginatedResult } from '~/common/pagination/pagination';

export type AssistantMessageRole = 'USER' | 'ASSISTANT';

export type AssistantMessageRecord = {
  id: string;
  conversationId: string;
  role: AssistantMessageRole;
  text: string;
  suggestedEstablishmentIds: string[];
  isFallback: boolean;
  providerMessageId: string | null;
  createdAt: Date;
};

export type AppendAssistantMessageInput = {
  conversationId: string;
  role: AssistantMessageRole;
  text: string;
  suggestedEstablishmentIds?: string[];
  isFallback?: boolean;
  providerMessageId?: string | null;
};

export type ListAssistantMessagesQuery = {
  conversationId: string;
  page: number;
  limit: number;
};

export abstract class AssistantMessageRepository {
  abstract append(input: AppendAssistantMessageInput): Promise<AssistantMessageRecord>;

  abstract existsByProviderMessageId(
    providerMessageId: string,
  ): Promise<boolean>;

  abstract findTurnByProviderMessageId(providerMessageId: string): Promise<{
    conversationId: string;
    assistantMessage: AssistantMessageRecord;
  } | null>;

  abstract listByConversation(
    query: ListAssistantMessagesQuery,
  ): Promise<PaginatedResult<AssistantMessageRecord>>;
}
