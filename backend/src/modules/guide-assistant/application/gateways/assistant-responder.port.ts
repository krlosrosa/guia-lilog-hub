import type { CityCategoryAvailabilityDto } from '~/modules/discovery/application/facades/discovery-search.facade';
import type { RankedEstablishment } from '~/modules/guide-assistant/application/gateways/establishment-search.port';

export type AssistantSuggestion = {
  establishmentId: string;
  name: string;
  neighborhood: string | null;
  slug: string;
  profileUrl: string;
};

export type AssistantReplyPayload = {
  text: string;
  suggestions: AssistantSuggestion[];
  suggestedEstablishmentIds: string[];
  isFallback: boolean;
};

export abstract class AssistantResponderPort {
  abstract compose(input: {
    city: { id: string; name: string; slug: string; hostname: string | null };
    query: string;
    candidates: RankedEstablishment[];
    hasMore: boolean;
    availableCategories: CityCategoryAvailabilityDto[];
  }): Promise<AssistantReplyPayload>;
}
