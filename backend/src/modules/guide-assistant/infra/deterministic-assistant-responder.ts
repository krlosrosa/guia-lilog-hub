import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  AssistantResponderPort,
  type AssistantReplyPayload,
  type AssistantSuggestion,
} from '~/modules/guide-assistant/application/gateways/assistant-responder.port';
import { AssistantPhrasingService } from '~/modules/guide-assistant/domain/assistant-phrasing.service';
import { buildProfileUrl } from '~/modules/guide-assistant/domain/build-profile-url';

@Injectable()
export class DeterministicAssistantResponder extends AssistantResponderPort {
  private readonly phrasing = new AssistantPhrasingService();

  constructor(private readonly configService: ConfigService) {
    super();
  }

  async compose(input: {
    city: { id: string; name: string; slug: string; hostname: string | null };
    query: string;
    candidates: Parameters<AssistantResponderPort['compose']>[0]['candidates'];
    hasMore: boolean;
    availableCategories: Parameters<
      AssistantResponderPort['compose']
    >[0]['availableCategories'];
  }): Promise<AssistantReplyPayload> {
    const maxSuggestions = this.configService.get<number>(
      'GUIDE_ASSISTANT_MAX_SUGGESTIONS',
      5,
    );
    const publicBaseDomain = this.configService.getOrThrow<string>(
      'APP_PUBLIC_BASE_DOMAIN',
    );
    const profileUrl = buildProfileUrl({
      slug: input.city.slug,
      hostname: input.city.hostname,
      publicBaseDomain,
    });

    if (input.candidates.length === 0) {
      return this.composeFallback(input, profileUrl);
    }

    const selected = input.candidates.slice(0, maxSuggestions);
    const suggestions: AssistantSuggestion[] = selected.map((candidate) => ({
      establishmentId: candidate.id,
      name: candidate.name,
      neighborhood: candidate.neighborhood,
      slug: candidate.slug,
      profileUrl,
    }));

    let text = this.phrasing.resultsIntro({
      cityName: input.city.name,
      query: input.query,
      count: selected.length,
    });

    if (input.hasMore) {
      text += `\n\n${this.phrasing.hasMoreHint()}`;
    }

    return {
      text,
      suggestions,
      suggestedEstablishmentIds: selected.map((candidate) => candidate.id),
      isFallback: false,
    };
  }

  private composeFallback(
    input: Parameters<AssistantResponderPort['compose']>[0],
    profileUrl: string,
  ): AssistantReplyPayload {
    const categories = input.availableCategories
      .filter((category) => category.establishmentCount > 0)
      .slice(0, 6)
      .map((category) => ({
        name: category.name,
        count: category.establishmentCount,
      }));

    const text = this.phrasing.noResults({
      cityName: input.city.name,
      query: input.query,
      categories,
      profileUrl,
    });

    return {
      text,
      suggestions: [],
      suggestedEstablishmentIds: [],
      isFallback: true,
    };
  }
}
