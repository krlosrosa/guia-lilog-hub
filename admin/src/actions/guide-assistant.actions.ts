'use server';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiMutateJson } from '~/lib/api-client';
import { assertSuperAdmin } from '~/lib/assert-role';

import type {
  GuideAssistantTestReplyDto,
  SendTestMessageInput,
} from '~/features/guide-assistant/guide-assistant.types';

const GUIDE_ASSISTANT_CITY_NOT_FOUND = 'GUIDE_ASSISTANT_CITY_NOT_FOUND';
const GUIDE_ASSISTANT_CITY_INACTIVE = 'GUIDE_ASSISTANT_CITY_INACTIVE';
const GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND =
  'GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND';
const GUIDE_ASSISTANT_RATE_LIMITED = 'GUIDE_ASSISTANT_RATE_LIMITED';
const GUIDE_ASSISTANT_SEARCH_UNAVAILABLE =
  'GUIDE_ASSISTANT_SEARCH_UNAVAILABLE';

function mapGuideAssistantFailure(
  status: number,
  reason: string | undefined,
  fallbackMessage: string,
): ActionResult<never> {
  if (reason === GUIDE_ASSISTANT_CITY_NOT_FOUND || status === 404) {
    return actionFailure('Cidade não encontrada. Verifique o slug selecionado.', {
      reason,
      statusCode: status,
    });
  }

  if (reason === GUIDE_ASSISTANT_CITY_INACTIVE) {
    return actionFailure(
      'A cidade selecionada está inativa. Escolha outra cidade ativa.',
      { reason, statusCode: status },
    );
  }

  if (reason === GUIDE_ASSISTANT_CONVERSATION_NOT_FOUND) {
    return actionFailure(
      'Conversa expirada ou não encontrada. Inicie uma nova conversa.',
      { reason, statusCode: status },
    );
  }

  if (reason === GUIDE_ASSISTANT_RATE_LIMITED || status === 429) {
    return actionFailure(
      'Limite de mensagens de teste atingido. Aguarde um minuto e tente novamente.',
      { reason, statusCode: status },
    );
  }

  if (reason === GUIDE_ASSISTANT_SEARCH_UNAVAILABLE || status === 503) {
    return actionFailure(
      'Busca semântica indisponível no momento. Tente novamente em instantes.',
      { reason, statusCode: status },
    );
  }

  return actionFailure(fallbackMessage, { reason, statusCode: status });
}

export async function sendTestMessage(
  input: SendTestMessageInput,
): Promise<ActionResult<GuideAssistantTestReplyDto>> {
  await assertSuperAdmin();

  const result = await apiMutateJson<GuideAssistantTestReplyDto>(
    '/v1/admin/guide-assistant/test',
    'POST',
    {
      citySlug: input.citySlug,
      message: input.message,
      ...(input.conversationId ? { conversationId: input.conversationId } : {}),
    },
  );

  if (!result.ok) {
    const reason =
      typeof result.payload.reason === 'string'
        ? result.payload.reason
        : undefined;

    return mapGuideAssistantFailure(
      result.status,
      reason,
      'Não foi possível enviar a mensagem de teste.',
    );
  }

  return { ok: true, data: result.data };
}
