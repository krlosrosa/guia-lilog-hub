export type GuideSearchSignalsDto = {
  similarity: number;
  rating: number;
  proximity: number;
  openNow: number;
  completeness: number;
};

export type GuideEstablishmentSuggestionDto = {
  establishmentId: string;
  name: string;
  neighborhood: string | null;
  slug: string;
  profileUrl: string;
};

export type GuideCategorySuggestionDto = {
  categoryId: string;
  name: string;
  slug: string;
  establishmentCount: number;
};

export type GuideAssistantReplyDto = {
  text: string;
  suggestions: GuideEstablishmentSuggestionDto[];
  isFallback: boolean;
};

export type GuideAssistantDebugItemDto = {
  establishmentId: string;
  similarity: number;
  score: number;
  signals: GuideSearchSignalsDto;
};

export type GuideAssistantSearchWeightsDto = {
  similarity: number;
  rating: number;
  proximity: number;
  openNow: number;
};

export type GuideAssistantDebugDto = {
  intent: string;
  effectiveQuery: string;
  usedLlm: boolean;
  minSimilarity: number;
  weights: GuideAssistantSearchWeightsDto;
  candidateLimit: number;
  billingVitrineGateEnabled: boolean;
  candidatesEvaluated: number;
  items: GuideAssistantDebugItemDto[];
  categorySuggestions?: GuideCategorySuggestionDto[];
};

export type GuideAssistantTestReplyDto = {
  conversationId: string;
  reply: GuideAssistantReplyDto;
  debug: GuideAssistantDebugDto;
};

export type SendTestMessageInput = {
  citySlug: string;
  message: string;
  conversationId?: string;
};

export type GuideAssistantCityOption = {
  id: string;
  name: string;
  stateCode: string;
  slug: string;
};
