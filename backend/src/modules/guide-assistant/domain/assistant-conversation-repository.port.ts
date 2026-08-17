export type AssistantConversationStatus = 'ACTIVE' | 'EXPIRED';

export type AssistantConversationRecord = {
  id: string;
  cityId: string;
  channelId: string | null;
  senderRef: string;
  status: AssistantConversationStatus;
  startedAt: Date;
  lastActivityAt: Date;
};

export type CreateAssistantConversationInput = {
  cityId: string;
  channelId: string | null;
  senderRef: string;
};

export abstract class AssistantConversationRepository {
  abstract findActive(
    channelId: string | null,
    senderRef: string,
  ): Promise<AssistantConversationRecord | null>;

  abstract findById(id: string): Promise<AssistantConversationRecord | null>;

  abstract create(
    input: CreateAssistantConversationInput,
  ): Promise<AssistantConversationRecord>;

  abstract touchActivity(conversationId: string): Promise<void>;

  abstract expire(conversationId: string): Promise<void>;
}
