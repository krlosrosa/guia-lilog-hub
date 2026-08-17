import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { DiscoverySearchFacade } from '~/modules/discovery/application/facades/discovery-search.facade';
import { AppendConversationTurnUseCase } from '~/modules/guide-assistant/application/append-conversation-turn.use-case';
import { AssistantReplyPolishPort } from '~/modules/guide-assistant/application/gateways/assistant-reply-polish.port';
import type { ReplyPolishKind } from '~/modules/guide-assistant/application/gateways/assistant-reply-polish.port';
import type { AssistantReplyPayload } from '~/modules/guide-assistant/application/gateways/assistant-responder.port';
import { AssistantResponderPort } from '~/modules/guide-assistant/application/gateways/assistant-responder.port';
import { ConversationStorePort } from '~/modules/guide-assistant/application/gateways/conversation-store.port';
import { EstablishmentDetailPort } from '~/modules/guide-assistant/application/gateways/establishment-detail.port';
import {
  EstablishmentSearchPort,
  type AssistantSearchResult,
  type RankedEstablishment,
} from '~/modules/guide-assistant/application/gateways/establishment-search.port';
import {
  LlmConversationResponderPort,
  type LlmConversationOutput,
} from '~/modules/guide-assistant/application/gateways/llm-conversation-responder.port';
import {
  MessagingChannelPort,
  type OutboundMessage,
} from '~/modules/guide-assistant/application/gateways/messaging-channel.port';
import { GetOrCreateConversationUseCase } from '~/modules/guide-assistant/application/get-or-create-conversation.use-case';
import { ResolveCityForChannelUseCase } from '~/modules/guide-assistant/application/resolve-city-for-channel.use-case';
import { AssistantMessageRepository } from '~/modules/guide-assistant/domain/assistant-message-repository.port';
import { buildProfileUrl } from '~/modules/guide-assistant/domain/build-profile-url';
import {
  ConversationIntentService,
  findCandidateReferenceInMessage,
  isGreetingOrSmallTalk,
  looksLikeDetailRequest,
  looksLikeExplicitSearchQuery,
  type ConversationIntent,
  type ItemReference,
} from '~/modules/guide-assistant/domain/conversation-intent.service';
import type {
  ConversationState,
  SuggestedCandidate,
} from '~/modules/guide-assistant/domain/conversation-state';
import { FollowUpResponderService } from '~/modules/guide-assistant/domain/follow-up-responder.service';
import {
  GUIDE_ASSISTANT_MESSAGE_DUPLICATED_REASON,
  GUIDE_ASSISTANT_RATE_LIMITED_REASON,
  GUIDE_ASSISTANT_SEARCH_UNAVAILABLE_REASON,
  type GuideAssistantFailureReason,
} from '~/modules/guide-assistant/domain/guide-assistant-reason-codes';
import { SenderRefHasher } from '~/modules/guide-assistant/domain/sender-ref.hasher';

export type GuideAssistantIntentKind = ConversationIntent['kind'];

export type GuideAssistantDebugPayload = {
  intent: GuideAssistantIntentKind;
  effectiveQuery: string;
  usedLlm: boolean;
  minSimilarity: number;
  weights: {
    similarity: number;
    rating: number;
    proximity: number;
    openNow: number;
  };
  candidateLimit: number;
  billingVitrineGateEnabled: boolean;
  candidatesEvaluated: number;
  items: Array<{
    establishmentId: string;
    similarity: number;
    score: number;
    signals: RankedEstablishment['signals'];
  }>;
};

export type HandleIncomingMessageInput = {
  citySlug?: string;
  channelExternalId?: string;
  senderId: string;
  message: string;
  conversationId?: string;
  providerMessageId?: string | null;
  includeDebug?: boolean;
};

export type HandleIncomingMessageOutput =
  | {
      success: true;
      conversationId: string;
      reply: AssistantReplyPayload;
      debug?: GuideAssistantDebugPayload;
      reason?: typeof GUIDE_ASSISTANT_MESSAGE_DUPLICATED_REASON;
    }
  | { success: false; reason: GuideAssistantFailureReason };

type ResolvedCity = {
  id: string;
  name: string;
  slug: string;
  hostname: string | null;
  channelId: string | null;
};

type TurnContext = {
  city: ResolvedCity;
  conversationId: string;
  state: ConversationState;
  userText: string;
  intent: ConversationIntent;
  maxSuggestions: number;
  profileUrl: string;
};

@Injectable()
export class HandleIncomingMessageUseCase extends AbstractUseCase<
  HandleIncomingMessageInput,
  HandleIncomingMessageOutput
> {
  private readonly intentService = new ConversationIntentService();
  private readonly followUpResponder = new FollowUpResponderService();

  constructor(
    private readonly resolveCityForChannelUseCase: ResolveCityForChannelUseCase,
    private readonly getOrCreateConversationUseCase: GetOrCreateConversationUseCase,
    private readonly appendConversationTurnUseCase: AppendConversationTurnUseCase,
    private readonly establishmentSearchPort: EstablishmentSearchPort,
    private readonly establishmentDetailPort: EstablishmentDetailPort,
    private readonly assistantResponderPort: AssistantResponderPort,
    private readonly llmConversationResponderPort: LlmConversationResponderPort,
    private readonly assistantReplyPolishPort: AssistantReplyPolishPort,
    private readonly discoverySearchFacade: DiscoverySearchFacade,
    private readonly conversationStore: ConversationStorePort,
    private readonly messagingChannelPort: MessagingChannelPort,
    private readonly messageRepository: AssistantMessageRepository,
    private readonly senderRefHasher: SenderRefHasher,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async execute(
    input: HandleIncomingMessageInput,
  ): Promise<HandleIncomingMessageOutput> {
    const cityResult = await this.resolveCityForChannelUseCase.execute({
      citySlug: input.citySlug,
      channelExternalId: input.channelExternalId,
    });

    if (!cityResult.success) {
      return cityResult;
    }

    const city = cityResult.city;
    const senderRef = this.senderRefHasher.hash(input.senderId);

    if (input.providerMessageId) {
      const duplicate = await this.messageRepository.findTurnByProviderMessageId(
        input.providerMessageId,
      );

      if (duplicate) {
        const state = await this.conversationStore.load(duplicate.conversationId);
        const reply =
          state?.lastReply ??
          this.replyFromAssistantMessage(duplicate.assistantMessage);

        return {
          success: true,
          conversationId: duplicate.conversationId,
          reply,
          reason: GUIDE_ASSISTANT_MESSAGE_DUPLICATED_REASON,
        };
      }
    }

    const rateLimit = this.configService.get<number>(
      'GUIDE_ASSISTANT_RATE_LIMIT_PER_MIN',
      20,
    );
    const allowed = await this.conversationStore.checkAndIncrementRateLimit(
      senderRef,
      rateLimit,
      60,
    );

    if (!allowed) {
      return { success: false, reason: GUIDE_ASSISTANT_RATE_LIMITED_REASON };
    }

    const conversationResult = await this.getOrCreateConversationUseCase.execute({
      cityId: city.id,
      channelId: city.channelId,
      senderRef,
      conversationId: input.conversationId,
    });

    if (!conversationResult.success) {
      return conversationResult;
    }

    const { conversationId, state } = conversationResult;
    const userText = input.message.trim();
    const intent = this.intentService.classify({
      message: userText,
      previousQuery: state.previousQuery,
      hasSuggestions: state.suggestedCandidates.length > 0,
      candidateNames: state.suggestedCandidates.map((candidate) => candidate.name),
    });

    const maxSuggestions = this.configService.get<number>(
      'GUIDE_ASSISTANT_MAX_SUGGESTIONS',
      5,
    );
    const profileUrl = buildProfileUrl({
      slug: city.slug,
      hostname: city.hostname,
      publicBaseDomain: this.configService.getOrThrow<string>(
        'APP_PUBLIC_BASE_DOMAIN',
      ),
    });

    const turnContext: TurnContext = {
      city,
      conversationId,
      state,
      userText,
      intent,
      maxSuggestions,
      profileUrl,
    };

    const turnResult = await this.resolveTurn(turnContext);
    if (!turnResult.success) {
      return turnResult;
    }

    const { reply, searchResult, usedLlm, effectiveIntent, effectiveQuery } =
      turnResult;

    await this.appendConversationTurnUseCase.execute({
      conversationId,
      userText,
      reply,
      providerMessageId: input.providerMessageId,
    });

    const nextState = this.buildNextState(
      state,
      userText,
      reply,
      effectiveIntent,
      effectiveQuery,
      searchResult,
    );
    const ttlSeconds = this.configService.get<number>(
      'GUIDE_ASSISTANT_CONVERSATION_TTL_SECONDS',
      1800,
    );
    await this.conversationStore.save(nextState, ttlSeconds);

    const outbound: OutboundMessage = {
      channelId: city.channelId,
      conversationId,
      recipientRef: senderRef,
      reply,
    };
    await this.messagingChannelPort.sendMessage(outbound);

    const debug: GuideAssistantDebugPayload | undefined = input.includeDebug
      ? this.buildDebugPayload({
          intent: effectiveIntent,
          effectiveQuery,
          usedLlm,
          searchResult,
          memoryCandidates: nextState.suggestedCandidates,
        })
      : undefined;

    return {
      success: true,
      conversationId,
      reply,
      debug,
    };
  }

  private async resolveTurn(context: TurnContext): Promise<
    | {
        success: true;
        reply: AssistantReplyPayload;
        searchResult: AssistantSearchResult | null;
        usedLlm: boolean;
        effectiveIntent: GuideAssistantIntentKind;
        effectiveQuery: string;
      }
    | { success: false; reason: GuideAssistantFailureReason }
  > {
    if (this.isLlmEnabled()) {
      const llmTurn = await this.tryResolveWithLlm(context);
      if (llmTurn) {
        return llmTurn;
      }

      if (
        (context.intent.kind === 'NEW_QUERY' ||
          context.intent.kind === 'REFINE') &&
        !looksLikeExplicitSearchQuery(context.userText)
      ) {
        return this.resolveUnresolvedTurn(context);
      }
    }

    if (context.intent.kind === 'NEW_QUERY' || context.intent.kind === 'REFINE') {
      return this.resolveSearchTurn(
        context,
        context.intent.query,
        context.intent.kind,
      );
    }

    if (context.intent.kind === 'RANK_COMPARE') {
      const followUp = this.followUpResponder.composeRankCompare({
        criterion: context.intent.criterion,
        candidates: context.state.suggestedCandidates,
        cityName: context.city.name,
      });

      return {
        success: true,
        reply: this.toReplyPayload(
          followUp,
          context.state.suggestedCandidates,
          context.profileUrl,
        ),
        searchResult: null,
        usedLlm: false,
        effectiveIntent: 'RANK_COMPARE',
        effectiveQuery: context.state.previousQuery ?? context.userText,
      };
    }

    if (context.intent.kind === 'DETAIL') {
      return this.resolveDetailTurn(context, context.intent.reference);
    }

    if (context.intent.kind === 'OUT_OF_SCOPE') {
      const followUp = this.followUpResponder.composeOutOfScope(context.city.name);
      return {
        success: true,
        reply: this.toReplyPayload(
          followUp,
          context.state.suggestedCandidates,
          context.profileUrl,
        ),
        searchResult: null,
        usedLlm: false,
        effectiveIntent: 'OUT_OF_SCOPE',
        effectiveQuery: context.state.previousQuery ?? context.userText,
      };
    }

    return this.resolveUnresolvedTurn(context);
  }

  private isLlmEnabled(): boolean {
    return this.configService.get<boolean>('GUIDE_ASSISTANT_LLM_ENABLED', false);
  }

  private async tryResolveWithLlm(context: TurnContext): Promise<
    | {
        success: true;
        reply: AssistantReplyPayload;
        searchResult: AssistantSearchResult | null;
        usedLlm: boolean;
        effectiveIntent: GuideAssistantIntentKind;
        effectiveQuery: string;
      }
    | { success: false; reason: GuideAssistantFailureReason }
    | null
  > {
    const llmResult = await this.callLlmConversation(context);
    if (!llmResult) {
      return null;
    }

    const routed = await this.routeLlmResult(context, llmResult);
    if (!routed.success) {
      return routed;
    }

    return {
      success: true,
      reply: routed.reply,
      searchResult: routed.searchResult,
      usedLlm: true,
      effectiveIntent: routed.effectiveIntent,
      effectiveQuery: routed.effectiveQuery,
    };
  }

  private async callLlmConversation(
    context: TurnContext,
  ): Promise<LlmConversationOutput | null> {
    return this.llmConversationResponderPort.respond({
      city: {
        id: context.city.id,
        name: context.city.name,
        slug: context.city.slug,
      },
      message: context.userText,
      previousQuery: context.state.previousQuery,
      recentTurnsSummary: this.summarizeRecentTurns(context.state.recentTurns),
      memoryCandidates: this.compactMemoryCandidates(context.state.suggestedCandidates),
    });
  }

  private async resolveSearchTurn(
    context: TurnContext,
    query: string,
    intentKind: 'NEW_QUERY' | 'REFINE',
  ): Promise<
    | {
        success: true;
        reply: AssistantReplyPayload;
        searchResult: AssistantSearchResult;
        usedLlm: boolean;
        effectiveIntent: GuideAssistantIntentKind;
        effectiveQuery: string;
      }
    | { success: false; reason: GuideAssistantFailureReason }
  > {
    const excludeIds =
      intentKind === 'REFINE'
        ? [...context.state.suggestedIds]
        : [];

    let searchResult: AssistantSearchResult;
    try {
      searchResult = await this.establishmentSearchPort.search({
        cityId: context.city.id,
        query,
        excludeIds,
        limit: context.maxSuggestions,
      });
    } catch {
      return { success: false, reason: GUIDE_ASSISTANT_SEARCH_UNAVAILABLE_REASON };
    }

    const availableCategories =
      await this.discoverySearchFacade.listCityCategoryAvailability(context.city.id);

    const reply = await this.assistantResponderPort.compose({
      city: {
        id: context.city.id,
        name: context.city.name,
        slug: context.city.slug,
        hostname: context.city.hostname,
      },
      query,
      candidates: searchResult.candidates,
      hasMore: searchResult.hasMore,
      availableCategories,
    });

    const polished = reply.isFallback
      ? await this.applyOptionalPolish({
          kind: 'NO_RESULTS',
          reply,
          cityName: context.city.name,
          query,
          candidateNames: [],
        })
      : { reply, usedPolish: false };

    return {
      success: true,
      reply: polished.reply,
      searchResult,
      usedLlm: polished.usedPolish,
      effectiveIntent: intentKind,
      effectiveQuery: query,
    };
  }

  private async resolveDetailTurn(
    context: TurnContext,
    reference: ItemReference,
  ): Promise<{
    success: true;
    reply: AssistantReplyPayload;
    searchResult: null;
    usedLlm: boolean;
    effectiveIntent: GuideAssistantIntentKind;
    effectiveQuery: string;
  }> {
    const candidate = this.resolveCandidateReference(
      reference,
      context.state.suggestedCandidates,
    );
    const details = candidate
      ? await this.establishmentDetailPort.findPublicDetailByIds(context.city.id, [
          candidate.establishmentId,
        ])
      : new Map();

    const followUp = this.followUpResponder.composeDetail({
      reference,
      candidates: context.state.suggestedCandidates,
      detail: candidate ? details.get(candidate.establishmentId) ?? null : null,
      cityName: context.city.name,
    });

    return {
      success: true,
      reply: this.toReplyPayload(
        followUp,
        context.state.suggestedCandidates,
        context.profileUrl,
      ),
      searchResult: null,
      usedLlm: false,
      effectiveIntent: 'DETAIL',
      effectiveQuery: context.state.previousQuery ?? context.userText,
    };
  }

  private async resolveUnresolvedTurn(context: TurnContext): Promise<{
    success: true;
    reply: AssistantReplyPayload;
    searchResult: AssistantSearchResult | null;
    usedLlm: boolean;
    effectiveIntent: GuideAssistantIntentKind;
    effectiveQuery: string;
  }> {
    if (isGreetingOrSmallTalk(context.userText)) {
      const greeting = this.followUpResponder.composeGreetingWelcome(
        context.city.name,
        context.userText,
      );

      return {
        success: true,
        reply: this.toReplyPayload(
          greeting,
          context.state.suggestedCandidates,
          context.profileUrl,
          false,
        ),
        searchResult: null,
        usedLlm: false,
        effectiveIntent: 'UNRESOLVED',
        effectiveQuery: context.userText,
      };
    }

    const followUp = this.followUpResponder.composeUnresolvedFallback({
      cityName: context.city.name,
      previousQuery: context.state.previousQuery,
      candidates: context.state.suggestedCandidates,
    });
    const baseReply = this.toReplyPayload(
      followUp,
      context.state.suggestedCandidates,
      context.profileUrl,
      followUp.suggestedEstablishmentIds.length === 0,
    );
    const polished = await this.applyOptionalPolish({
      kind: 'UNRESOLVED',
      reply: baseReply,
      cityName: context.city.name,
      query: context.state.previousQuery,
      candidateNames: context.state.suggestedCandidates.map(
        (candidate) => candidate.name,
      ),
    });

    return {
      success: true,
      reply: polished.reply,
      searchResult: null,
      usedLlm: polished.usedPolish,
      effectiveIntent: 'UNRESOLVED',
      effectiveQuery: context.state.previousQuery ?? context.userText,
    };
  }

  private async routeLlmResult(
    context: TurnContext,
    llmResult: LlmConversationOutput,
  ): Promise<
    | {
        success: true;
        reply: AssistantReplyPayload;
        searchResult: AssistantSearchResult | null;
        effectiveIntent: GuideAssistantIntentKind;
        effectiveQuery: string;
      }
    | { success: false; reason: GuideAssistantFailureReason }
  > {
    const allowedIds = new Set(
      context.state.suggestedCandidates.map((candidate) => candidate.establishmentId),
    );
    const filteredIds = llmResult.referencedEstablishmentIds.filter((id) =>
      allowedIds.has(id),
    );

    if (llmResult.intent === 'RANK_COMPARE' && llmResult.rankCriterion) {
      const followUp = this.followUpResponder.composeRankCompare({
        criterion: llmResult.rankCriterion,
        candidates: context.state.suggestedCandidates,
        cityName: context.city.name,
      });
      return {
        success: true,
        reply: this.toReplyPayload(
          followUp,
          context.state.suggestedCandidates,
          context.profileUrl,
        ),
        searchResult: null,
        effectiveIntent: 'RANK_COMPARE',
        effectiveQuery: context.state.previousQuery ?? context.userText,
      };
    }

    if (llmResult.intent === 'OUT_OF_SCOPE') {
      const followUp = this.followUpResponder.composeOutOfScope(context.city.name);
      return {
        success: true,
        reply: this.toReplyPayload(
          followUp,
          context.state.suggestedCandidates,
          context.profileUrl,
        ),
        searchResult: null,
        effectiveIntent: 'OUT_OF_SCOPE',
        effectiveQuery: context.state.previousQuery ?? context.userText,
      };
    }

    if (llmResult.intent === 'NEW_QUERY' || llmResult.intent === 'REFINE') {
      const detailTurn = await this.tryRouteDetailTurn(context, llmResult);
      if (detailTurn) {
        return detailTurn;
      }

      const query =
        llmResult.searchQuery?.trim() ||
        context.state.previousQuery ||
        context.userText;

      if (!looksLikeExplicitSearchQuery(query)) {
        return this.composeLlmAnswerTurn(context, llmResult, filteredIds);
      }

      const searchTurn = await this.resolveSearchTurn(
        context,
        query,
        llmResult.intent,
      );

      if (!searchTurn.success) {
        return searchTurn;
      }

      return {
        success: true,
        reply: searchTurn.reply,
        searchResult: searchTurn.searchResult,
        effectiveIntent: llmResult.intent,
        effectiveQuery: llmResult.searchQuery ?? context.userText,
      };
    }

    const detailTurn = await this.tryRouteDetailTurn(context, llmResult);
    if (detailTurn) {
      return detailTurn;
    }

    return this.composeLlmAnswerTurn(context, llmResult, filteredIds);
  }

  private async tryRouteDetailTurn(
    context: TurnContext,
    llmResult: LlmConversationOutput,
  ): Promise<
    | {
        success: true;
        reply: AssistantReplyPayload;
        searchResult: null;
        effectiveIntent: GuideAssistantIntentKind;
        effectiveQuery: string;
      }
    | null
  > {
    const reference = this.resolveDetailReference(context, llmResult);
    if (!reference) {
      return null;
    }

    const detailTurn = await this.resolveDetailTurn(context, reference);

    return {
      success: true,
      reply: detailTurn.reply,
      searchResult: null,
      effectiveIntent: 'DETAIL',
      effectiveQuery: context.state.previousQuery ?? context.userText,
    };
  }

  private composeLlmAnswerTurn(
    context: TurnContext,
    llmResult: LlmConversationOutput,
    referencedIds: string[],
  ): {
    success: true;
    reply: AssistantReplyPayload;
    searchResult: null;
    effectiveIntent: GuideAssistantIntentKind;
    effectiveQuery: string;
  } {
    const fallback = this.followUpResponder.composeGreetingWelcome(
      context.city.name,
      context.userText,
    );
    const text = llmResult.answer.trim() || fallback.text;

    return {
      success: true,
      reply: this.toReplyPayload(
        {
          text,
          suggestedEstablishmentIds: referencedIds.slice(0, context.maxSuggestions),
        },
        context.state.suggestedCandidates,
        context.profileUrl,
      ),
      searchResult: null,
      effectiveIntent: 'UNRESOLVED',
      effectiveQuery: context.userText,
    };
  }

  private async applyOptionalPolish(input: {
    kind: ReplyPolishKind;
    reply: AssistantReplyPayload;
    cityName: string;
    query: string | null;
    candidateNames: string[];
  }): Promise<{ reply: AssistantReplyPayload; usedPolish: boolean }> {
    const polishedText = await this.assistantReplyPolishPort.polish({
      kind: input.kind,
      baseText: input.reply.text,
      city: { name: input.cityName },
      query: input.query,
      candidateNames: input.candidateNames,
    });

    if (!polishedText) {
      return { reply: input.reply, usedPolish: false };
    }

    return {
      reply: {
        ...input.reply,
        text: polishedText,
      },
      usedPolish: true,
    };
  }

  private referenceFromLlm(
    llmResult: LlmConversationOutput,
  ): ItemReference | null {
    if (llmResult.detailIndex) {
      return { kind: 'position', index: llmResult.detailIndex };
    }

    if (llmResult.detailName?.trim()) {
      return { kind: 'name', value: llmResult.detailName.trim() };
    }

    return null;
  }

  private resolveDetailReference(
    context: TurnContext,
    llmResult: LlmConversationOutput,
  ): ItemReference | null {
    const fromLlm = this.referenceFromLlm(llmResult);
    if (fromLlm) {
      return fromLlm;
    }

    const candidateNames = context.state.suggestedCandidates.map(
      (candidate) => candidate.name,
    );

    if (!looksLikeDetailRequest(context.userText)) {
      return null;
    }

    return findCandidateReferenceInMessage(context.userText, candidateNames);
  }

  private resolveCandidateReference(
    reference: ItemReference,
    candidates: SuggestedCandidate[],
  ): SuggestedCandidate | null {
    if (reference.kind === 'position') {
      const index = reference.index - 1;
      return index >= 0 && index < candidates.length ? candidates[index] : null;
    }

    const normalizedTarget = reference.value.toLowerCase();
    return (
      candidates.find((candidate) =>
        candidate.name.toLowerCase().includes(normalizedTarget),
      ) ?? null
    );
  }

  private compactMemoryCandidates(candidates: SuggestedCandidate[]) {
    const maxCandidates = this.configService.get<number>(
      'GUIDE_ASSISTANT_LLM_MAX_CANDIDATES',
      5,
    );

    return candidates.slice(0, maxCandidates).map((candidate) => ({
      establishmentId: candidate.establishmentId,
      name: candidate.name,
      neighborhood: candidate.neighborhood,
      signals: {
        rating: candidate.signals.rating,
        proximity: candidate.signals.proximity,
        openNow: candidate.signals.openNow,
      },
    }));
  }

  private summarizeRecentTurns(
    recentTurns: ConversationState['recentTurns'],
  ): string {
    const maxTurns = this.configService.get<number>(
      'GUIDE_ASSISTANT_LLM_MAX_TURNS',
      4,
    );

    return recentTurns
      .slice(-maxTurns)
      .map((turn) => `${turn.role}: ${turn.text}`)
      .join('\n');
  }

  private toReplyPayload(
    followUp: { text: string; suggestedEstablishmentIds: string[] },
    candidates: SuggestedCandidate[],
    profileUrl: string,
    isFallback = false,
  ): AssistantReplyPayload {
    const suggestions = followUp.suggestedEstablishmentIds.map((establishmentId) => {
      const candidate = candidates.find(
        (item) => item.establishmentId === establishmentId,
      );

      return {
        establishmentId,
        name: candidate?.name ?? '',
        neighborhood: candidate?.neighborhood ?? null,
        slug: candidate?.slug ?? '',
        profileUrl,
      };
    });

    return {
      text: followUp.text,
      suggestions,
      suggestedEstablishmentIds: followUp.suggestedEstablishmentIds,
      isFallback,
    };
  }

  private buildNextState(
    state: ConversationState,
    userText: string,
    reply: AssistantReplyPayload,
    effectiveIntent: GuideAssistantIntentKind,
    effectiveQuery: string,
    searchResult: AssistantSearchResult | null,
  ): ConversationState {
    const now = new Date().toISOString();
    const recentTurns = [
      ...state.recentTurns,
      { role: 'USER' as const, text: userText, at: now },
      { role: 'ASSISTANT' as const, text: reply.text, at: now },
    ].slice(-10);

    if (effectiveIntent === 'NEW_QUERY' && searchResult) {
      const suggestedCandidates = this.buildSuggestedCandidates(
        searchResult.candidates,
      );
      return {
        conversationId: state.conversationId,
        cityId: state.cityId,
        previousQuery: effectiveQuery,
        suggestedIds: reply.suggestedEstablishmentIds,
        suggestedCandidates,
        recentTurns,
        lastReply: reply,
      };
    }

    if (effectiveIntent === 'REFINE' && searchResult) {
      const newCandidates = this.buildSuggestedCandidates(searchResult.candidates);
      return {
        conversationId: state.conversationId,
        cityId: state.cityId,
        previousQuery: state.previousQuery,
        suggestedIds: [...state.suggestedIds, ...reply.suggestedEstablishmentIds],
        suggestedCandidates: [...state.suggestedCandidates, ...newCandidates],
        recentTurns,
        lastReply: reply,
      };
    }

    return {
      conversationId: state.conversationId,
      cityId: state.cityId,
      previousQuery: state.previousQuery,
      suggestedIds: state.suggestedIds,
      suggestedCandidates: state.suggestedCandidates,
      recentTurns,
      lastReply: reply,
    };
  }

  private buildSuggestedCandidates(
    candidates: RankedEstablishment[],
  ): SuggestedCandidate[] {
    return candidates.map((candidate) => ({
      establishmentId: candidate.id,
      name: candidate.name,
      neighborhood: candidate.neighborhood,
      slug: candidate.slug,
      signals: candidate.signals,
    }));
  }

  private buildDebugPayload(input: {
    intent: GuideAssistantIntentKind;
    effectiveQuery: string;
    usedLlm: boolean;
    searchResult: AssistantSearchResult | null;
    memoryCandidates: SuggestedCandidate[];
  }): GuideAssistantDebugPayload {
    const debugSource = input.searchResult?.debug;
    const items = input.searchResult
      ? input.searchResult.candidates.map((candidate) => ({
          establishmentId: candidate.id,
          similarity: candidate.similarity,
          score: candidate.score,
          signals: candidate.signals,
        }))
      : input.memoryCandidates.map((candidate) => ({
          establishmentId: candidate.establishmentId,
          similarity: candidate.signals.similarity,
          score: candidate.signals.rating,
          signals: candidate.signals,
        }));

    return {
      intent: input.intent,
      effectiveQuery: input.effectiveQuery,
      usedLlm: input.usedLlm,
      minSimilarity: debugSource?.minSimilarity ?? 0,
      weights: debugSource?.weights ?? {
        similarity: 0.5,
        rating: 0.2,
        proximity: 0.2,
        openNow: 0.1,
      },
      candidateLimit: debugSource?.candidateLimit ?? 0,
      billingVitrineGateEnabled: debugSource?.billingVitrineGateEnabled ?? false,
      candidatesEvaluated:
        debugSource?.candidatesEvaluated ?? input.memoryCandidates.length,
      items,
    };
  }

  private replyFromAssistantMessage(message: {
    text: string;
    suggestedEstablishmentIds: string[];
    isFallback: boolean;
  }): AssistantReplyPayload {
    return {
      text: message.text,
      suggestions: message.suggestedEstablishmentIds.map((establishmentId) => ({
        establishmentId,
        name: '',
        neighborhood: null,
        slug: '',
        profileUrl: '',
      })),
      suggestedEstablishmentIds: message.suggestedEstablishmentIds,
      isFallback: message.isFallback,
    };
  }
}
