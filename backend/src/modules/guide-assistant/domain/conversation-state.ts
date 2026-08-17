import type { AssistantReplyPayload } from '~/modules/guide-assistant/application/gateways/assistant-responder.port';
import type { RankedEstablishment } from '~/modules/guide-assistant/application/gateways/establishment-search.port';

export type ConversationTurn = {
  role: 'USER' | 'ASSISTANT';
  text: string;
  at: string;
};

export type SuggestedCandidate = {
  establishmentId: string;
  name: string;
  neighborhood: string | null;
  slug: string;
  signals: RankedEstablishment['signals'];
};

export type ConversationState = {
  conversationId: string;
  cityId: string;
  previousQuery: string | null;
  suggestedIds: string[];
  suggestedCandidates: SuggestedCandidate[];
  recentTurns: ConversationTurn[];
  lastReply?: AssistantReplyPayload;
};
