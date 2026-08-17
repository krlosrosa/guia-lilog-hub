import type { BusinessHours } from '~/features/establishment-owner/establishment.types';

export type SuggestField = 'description' | 'taxonomy' | 'hours';

export type DescriptionSuggestion = {
  description: string;
};

export type TaxonomySuggestionAttribute = {
  id: string;
  name: string;
};

export type TaxonomySuggestion = {
  categoryId: string | null;
  categoryName: string | null;
  subcategoryId: string | null;
  subcategoryName: string | null;
  attributes: TaxonomySuggestionAttribute[];
};

export type HoursSuggestion = {
  businessHours: BusinessHours;
};

export type SuggestEstablishmentFieldResponse =
  | { field: 'description'; suggestion: DescriptionSuggestion }
  | { field: 'taxonomy'; suggestion: TaxonomySuggestion }
  | { field: 'hours'; suggestion: HoursSuggestion };

export const AI_SUGGESTION_UNAVAILABLE_REASON = 'AI_SUGGESTION_UNAVAILABLE';
export const AI_SUGGESTION_BILLING_REASON = 'AI_SUGGESTION_BILLING';
export const AI_SUGGESTION_INVALID_OUTPUT_REASON = 'AI_SUGGESTION_INVALID_OUTPUT';
export const AI_SUGGESTION_PROMPT_REQUIRED_REASON = 'AI_SUGGESTION_PROMPT_REQUIRED';

export function mapAiSuggestionReasonToMessage(reason: string | undefined): string {
  switch (reason) {
    case AI_SUGGESTION_BILLING_REASON:
      return 'O serviço de IA está temporariamente indisponível por limite de faturamento. Continue preenchendo manualmente.';
    case AI_SUGGESTION_INVALID_OUTPUT_REASON:
      return 'Não foi possível gerar uma sugestão válida. Tente reformular seu texto.';
    case AI_SUGGESTION_PROMPT_REQUIRED_REASON:
      return 'Descreva o que você quer antes de gerar a sugestão.';
    case AI_SUGGESTION_UNAVAILABLE_REASON:
    default:
      return 'O assistente de IA está indisponível no momento. Você pode continuar preenchendo manualmente.';
  }
}
