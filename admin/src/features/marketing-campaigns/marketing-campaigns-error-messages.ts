import {
  MARKETING_AGENT_NOT_FOUND_REASON,
  MARKETING_AI_PROVIDER_ERROR_REASON,
  MARKETING_AI_PROVIDER_BILLING_REASON,
  MARKETING_CAMPAIGN_NOT_FOUND_REASON,
  MARKETING_INVALID_AI_OUTPUT_REASON,
  MARKETING_OUT_OF_SCOPE_REASON,
  MARKETING_POST_NOT_FOUND_REASON,
  MARKETING_QUOTA_EXCEEDED_REASON,
  MARKETING_SESSION_NOT_FOUND_REASON,
  MARKETING_SESSION_NOT_READY_REASON,
} from '~/features/marketing-campaigns/marketing-reason-codes';

export const marketingErrorMessages = {
  agentNotFound: 'Agente de marketing não encontrado ou indisponível.',
  sessionNotFound: 'Sessão de onboarding não encontrada. Inicie novamente pelo catálogo.',
  sessionNotReady: 'Complete o onboarding antes de gerar o conteúdo.',
  campaignNotFound: 'Campanha não encontrada.',
  postNotFound: 'Conteúdo não encontrado.',
  quotaExceeded:
    'Você atingiu o limite mensal de gerações com IA. Tente novamente no próximo mês.',
  aiProviderError:
    'O serviço de IA está temporariamente indisponível. Tente novamente em instantes.',
  aiProviderBillingError:
    'Os créditos da OpenAI acabaram. O onboarding e os textos usam OpenAI — recarregue em platform.openai.com ou troque OPENAI_API_KEY.',
  invalidAiOutput:
    'Não foi possível validar a resposta da IA. Tente reformular ou ajustar o briefing.',
  outOfScope:
    'Esse pedido está fora do escopo deste agente. Descreva um ajuste relacionado ao conteúdo gerado.',
  brandProfileSave: 'Não foi possível salvar o perfil de marca.',
  generic: 'Não foi possível concluir a operação. Tente novamente.',
} as const;

export function mapMarketingReasonToMessage(reason?: string): string {
  switch (reason) {
    case MARKETING_AGENT_NOT_FOUND_REASON:
      return marketingErrorMessages.agentNotFound;
    case MARKETING_SESSION_NOT_FOUND_REASON:
      return marketingErrorMessages.sessionNotFound;
    case MARKETING_SESSION_NOT_READY_REASON:
      return marketingErrorMessages.sessionNotReady;
    case MARKETING_CAMPAIGN_NOT_FOUND_REASON:
      return marketingErrorMessages.campaignNotFound;
    case MARKETING_POST_NOT_FOUND_REASON:
      return marketingErrorMessages.postNotFound;
    case MARKETING_QUOTA_EXCEEDED_REASON:
      return marketingErrorMessages.quotaExceeded;
    case MARKETING_AI_PROVIDER_ERROR_REASON:
      return marketingErrorMessages.aiProviderError;
    case MARKETING_AI_PROVIDER_BILLING_REASON:
      return marketingErrorMessages.aiProviderBillingError;
    case MARKETING_INVALID_AI_OUTPUT_REASON:
      return marketingErrorMessages.invalidAiOutput;
    case MARKETING_OUT_OF_SCOPE_REASON:
      return marketingErrorMessages.outOfScope;
    default:
      return marketingErrorMessages.generic;
  }
}
