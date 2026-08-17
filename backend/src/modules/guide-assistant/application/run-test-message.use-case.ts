import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { AssistantReplyPayload } from '~/modules/guide-assistant/application/gateways/assistant-responder.port';
import {
  HandleIncomingMessageUseCase,
  type GuideAssistantDebugPayload,
} from '~/modules/guide-assistant/application/handle-incoming-message.use-case';
import type { GuideAssistantFailureReason } from '~/modules/guide-assistant/domain/guide-assistant-reason-codes';

export type RunTestMessageInput = {
  citySlug: string;
  message: string;
  conversationId?: string;
  adminUserId: string;
};

export type RunTestMessageOutput =
  | {
      success: true;
      conversationId: string;
      reply: AssistantReplyPayload;
      debug: GuideAssistantDebugPayload;
    }
  | { success: false; reason: GuideAssistantFailureReason };

@Injectable()
export class RunTestMessageUseCase extends AbstractUseCase<
  RunTestMessageInput,
  RunTestMessageOutput
> {
  constructor(
    private readonly handleIncomingMessageUseCase: HandleIncomingMessageUseCase,
  ) {
    super();
  }

  async execute(input: RunTestMessageInput): Promise<RunTestMessageOutput> {
    const result = await this.handleIncomingMessageUseCase.execute({
      citySlug: input.citySlug,
      senderId: input.adminUserId,
      message: input.message,
      conversationId: input.conversationId,
      includeDebug: true,
    });

    if (!result.success) {
      return result;
    }

    return {
      success: true,
      conversationId: result.conversationId,
      reply: result.reply,
      debug: result.debug ?? {
        intent: 'NEW_QUERY',
        effectiveQuery: input.message.trim(),
        usedLlm: false,
        minSimilarity: 0,
        weights: {
          similarity: 0,
          rating: 0,
          proximity: 0,
          openNow: 0,
        },
        candidateLimit: 0,
        billingVitrineGateEnabled: false,
        candidatesEvaluated: 0,
        items: [],
      },
    };
  }
}
