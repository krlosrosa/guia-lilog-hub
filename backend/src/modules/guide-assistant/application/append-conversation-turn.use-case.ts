import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { AssistantReplyPayload } from '~/modules/guide-assistant/application/gateways/assistant-responder.port';
import { AssistantConversationRepository } from '~/modules/guide-assistant/domain/assistant-conversation-repository.port';
import { AssistantMessageRepository } from '~/modules/guide-assistant/domain/assistant-message-repository.port';

export type AppendConversationTurnInput = {
  conversationId: string;
  userText: string;
  reply: AssistantReplyPayload;
  providerMessageId?: string | null;
};

@Injectable()
export class AppendConversationTurnUseCase extends AbstractUseCase<
  AppendConversationTurnInput,
  void
> {
  constructor(
    private readonly conversationRepository: AssistantConversationRepository,
    private readonly messageRepository: AssistantMessageRepository,
  ) {
    super();
  }

  async execute(input: AppendConversationTurnInput): Promise<void> {
    await this.messageRepository.append({
      conversationId: input.conversationId,
      role: 'USER',
      text: input.userText,
      providerMessageId: input.providerMessageId ?? null,
    });

    await this.messageRepository.append({
      conversationId: input.conversationId,
      role: 'ASSISTANT',
      text: input.reply.text,
      suggestedEstablishmentIds: input.reply.suggestedEstablishmentIds,
      isFallback: input.reply.isFallback,
    });

    await this.conversationRepository.touchActivity(input.conversationId);
  }
}
