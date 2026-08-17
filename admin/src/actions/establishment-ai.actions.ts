'use server';

import {
  actionFailure,
  DomainActionError,
  runAction,
  type ActionResult,
} from '~/lib/action-result';
import { apiMutateJson } from '~/lib/api-client';
import { assertEstablishmentOwner } from '~/lib/assert-role';

import {
  AI_SUGGESTION_PROMPT_REQUIRED_REASON,
  mapAiSuggestionReasonToMessage,
  type SuggestEstablishmentFieldResponse,
  type SuggestField,
} from '~/features/establishment-owner/ai-suggestion/ai-suggestion.types';

type SuggestEstablishmentFieldInput = {
  establishmentId: string;
  field: SuggestField;
  prompt: string;
};

export async function suggestEstablishmentField(
  input: SuggestEstablishmentFieldInput,
): Promise<ActionResult<SuggestEstablishmentFieldResponse>> {
  const trimmedPrompt = input.prompt.trim();
  if (!trimmedPrompt) {
    return actionFailure(
      mapAiSuggestionReasonToMessage(AI_SUGGESTION_PROMPT_REQUIRED_REASON),
      { reason: AI_SUGGESTION_PROMPT_REQUIRED_REASON },
    );
  }

  return runAction(async () => {
    await assertEstablishmentOwner();

    const result = await apiMutateJson<SuggestEstablishmentFieldResponse>(
      `/v1/establishments/${input.establishmentId}/ai-suggestions`,
      'POST',
      {
        field: input.field,
        prompt: trimmedPrompt,
      },
    );

    if (!result.ok) {
      const reason =
        typeof result.payload.reason === 'string'
          ? result.payload.reason
          : undefined;
      throw new DomainActionError(mapAiSuggestionReasonToMessage(reason), {
        reason,
        statusCode: result.status,
      });
    }

    return result.data;
  });
}
