import type { AssistantReplyPayload } from '~/modules/guide-assistant/application/gateways/assistant-responder.port';

export type OutboundMessage = {
  channelId: string | null;
  conversationId: string;
  recipientRef: string;
  reply: AssistantReplyPayload;
};

export type InboundMessage = {
  channelId: string | null;
  senderId: string;
  text: string;
  providerMessageId: string | null;
  receivedAt: Date;
};

export abstract class MessagingChannelPort {
  abstract sendMessage(message: OutboundMessage): Promise<void>;
}
