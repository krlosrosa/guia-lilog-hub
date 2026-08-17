import { BACKEND_UNAVAILABLE_REASON } from '~/lib/api-client';
import { BACKEND_UNAVAILABLE_MESSAGE } from '~/features/auth/auth.messages';

export const REVIEW_NOT_FOUND_REASON = 'REVIEW_NOT_FOUND' as const;
export const REVIEW_ALREADY_ANSWERED_REASON = 'REVIEW_ALREADY_ANSWERED' as const;
export const REVIEW_REPLY_NOT_FOUND_REASON = 'REVIEW_REPLY_NOT_FOUND' as const;
export const REVIEW_REPLY_INVALID_REASON = 'REVIEW_REPLY_INVALID' as const;
export const REVIEW_REPORT_ALREADY_PENDING_REASON =
  'REVIEW_REPORT_ALREADY_PENDING' as const;

export function mapReviewReasonToMessage(
  reason: string | undefined,
  fallback: string,
): string {
  if (reason === REVIEW_NOT_FOUND_REASON) {
    return 'Esta avaliação não foi encontrada ou não está mais disponível.';
  }

  if (reason === REVIEW_ALREADY_ANSWERED_REASON) {
    return 'Esta avaliação já possui uma resposta publicada.';
  }

  if (reason === REVIEW_REPLY_NOT_FOUND_REASON) {
    return 'Não há resposta publicada para editar ou remover.';
  }

  if (reason === REVIEW_REPLY_INVALID_REASON) {
    return 'A resposta precisa ter entre 1 e 1.000 caracteres.';
  }

  if (reason === REVIEW_REPORT_ALREADY_PENDING_REASON) {
    return 'Já existe uma denúncia pendente para esta avaliação.';
  }

  if (reason === BACKEND_UNAVAILABLE_REASON) {
    return BACKEND_UNAVAILABLE_MESSAGE;
  }

  return fallback;
}

export const reviewErrorMessages = {
  list: 'Não foi possível carregar as avaliações.',
  summary: 'Não foi possível carregar o resumo de reputação.',
  reply: 'Não foi possível publicar a resposta.',
  updateReply: 'Não foi possível atualizar a resposta.',
  removeReply: 'Não foi possível remover a resposta.',
  report: 'Não foi possível registrar a denúncia.',
} as const;
