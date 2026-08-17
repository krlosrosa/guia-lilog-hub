'use server';

import { revalidatePath } from 'next/cache';

import { listEstablishments } from '~/actions/establishments.actions';
import {
  mapReviewReasonToMessage,
  reviewErrorMessages,
} from '~/features/reviews/review-error-messages';
import { REVIEW_REPLY_MAX_LENGTH } from '~/features/reviews/review.helpers';
import type {
  ListEstablishmentReviewsInput,
  PaginatedReviews,
  ReviewDto,
  ReviewReportDto,
  ReviewReportReason,
  ReviewsPageData,
  ReviewSummaryDto,
} from '~/features/reviews/review.types';
import {
  actionFailure,
  DomainActionError,
  type ActionResult,
  runAction,
} from '~/lib/action-result';
import {
  apiClient,
  apiMutateJson,
  BackendFetchError,
  type ApiErrorPayload,
} from '~/lib/api-client';
import { assertEstablishmentOwner } from '~/lib/assert-role';

const REVIEWS_PATH = '/avaliacoes';

function extractReason(payload: ApiErrorPayload): string | undefined {
  if (typeof payload.reason === 'string') {
    return payload.reason;
  }

  if (
    payload.message &&
    typeof payload.message === 'object' &&
    'reason' in payload.message &&
    typeof payload.message.reason === 'string'
  ) {
    return payload.message.reason;
  }

  return undefined;
}

function mapMutationFailure(
  payload: ApiErrorPayload,
  status: number,
  fallback: string,
): never {
  const reason = extractReason(payload);
  throw new DomainActionError(mapReviewReasonToMessage(reason, fallback), {
    reason,
    statusCode: status,
  });
}

function revalidateReviewsPath(): void {
  revalidatePath(REVIEWS_PATH);
}

function buildListQuery(input: ListEstablishmentReviewsInput): string {
  const params = new URLSearchParams();
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;

  params.set('page', String(page));
  params.set('limit', String(limit));

  if (input.replyStatus) {
    params.set('replyStatus', input.replyStatus);
  }

  if (input.rating) {
    params.set('rating', String(input.rating));
  }

  if (input.sortOrder) {
    params.set('sortOrder', input.sortOrder);
  }

  return params.toString();
}

export async function listEstablishmentReviews(
  input: ListEstablishmentReviewsInput,
): Promise<PaginatedReviews> {
  await assertEstablishmentOwner();
  const query = buildListQuery(input);

  return apiClient.get<PaginatedReviews>(
    `/v1/establishments/${input.establishmentId}/reviews?${query}`,
  );
}

export async function getEstablishmentReviewSummary(
  establishmentId: string,
): Promise<ReviewSummaryDto> {
  await assertEstablishmentOwner();

  const response = await apiClient.get<{ summary: ReviewSummaryDto }>(
    `/v1/establishments/${establishmentId}/reviews/summary`,
  );

  return response.summary;
}

export async function prefetchReviewsPage(
  initialEstablishmentId?: string,
): Promise<ReviewsPageData> {
  await assertEstablishmentOwner();

  const establishments = await listEstablishments({ page: 1, limit: 100 });
  const establishmentOptions = establishments.data.map((establishment) => ({
    id: establishment.id,
    name: establishment.name,
  }));

  const resolvedInitialEstablishmentId =
    initialEstablishmentId &&
    establishmentOptions.some(
      (establishment) => establishment.id === initialEstablishmentId,
    )
      ? initialEstablishmentId
      : (establishmentOptions[0]?.id ?? null);

  return {
    establishments: establishmentOptions,
    initialEstablishmentId: resolvedInitialEstablishmentId,
  };
}

export async function replyToReview(input: {
  establishmentId: string;
  reviewId: string;
  replyText: string;
}): Promise<ActionResult<ReviewDto>> {
  return runAction(async () => {
    await assertEstablishmentOwner();

    const result = await apiMutateJson<{ review: ReviewDto }>(
      `/v1/establishments/${input.establishmentId}/reviews/${input.reviewId}/reply`,
      'POST',
      { replyText: input.replyText },
    );

    if (!result.ok) {
      mapMutationFailure(result.payload, result.status, reviewErrorMessages.reply);
    }

    revalidateReviewsPath();
    return result.data.review;
  });
}

export async function updateReviewReply(input: {
  establishmentId: string;
  reviewId: string;
  replyText: string;
}): Promise<ActionResult<ReviewDto>> {
  return runAction(async () => {
    await assertEstablishmentOwner();

    const result = await apiMutateJson<{ review: ReviewDto }>(
      `/v1/establishments/${input.establishmentId}/reviews/${input.reviewId}/reply`,
      'PATCH',
      { replyText: input.replyText },
    );

    if (!result.ok) {
      mapMutationFailure(
        result.payload,
        result.status,
        reviewErrorMessages.updateReply,
      );
    }

    revalidateReviewsPath();
    return result.data.review;
  });
}

export async function removeReviewReply(input: {
  establishmentId: string;
  reviewId: string;
}): Promise<ActionResult<void>> {
  return runAction(async () => {
    await assertEstablishmentOwner();

    const result = await apiMutateJson<void>(
      `/v1/establishments/${input.establishmentId}/reviews/${input.reviewId}/reply`,
      'DELETE',
    );

    if (!result.ok) {
      mapMutationFailure(
        result.payload,
        result.status,
        reviewErrorMessages.removeReply,
      );
    }

    revalidateReviewsPath();
    return undefined;
  });
}

export async function reportReview(input: {
  establishmentId: string;
  reviewId: string;
  reason: ReviewReportReason;
  description?: string;
}): Promise<ActionResult<ReviewReportDto>> {
  return runAction(async () => {
    await assertEstablishmentOwner();

    const result = await apiMutateJson<{ report: ReviewReportDto }>(
      `/v1/establishments/${input.establishmentId}/reviews/${input.reviewId}/report`,
      'POST',
      {
        reason: input.reason,
        description: input.description,
      },
    );

    if (!result.ok) {
      mapMutationFailure(result.payload, result.status, reviewErrorMessages.report);
    }

    revalidateReviewsPath();
    return result.data.report;
  });
}

function validateReplyText(replyText: string): ActionResult<never> | null {
  const trimmed = replyText.trim();

  if (trimmed.length === 0) {
    return actionFailure('Escreva uma resposta antes de publicar.');
  }

  if (trimmed.length > REVIEW_REPLY_MAX_LENGTH) {
    return actionFailure(
      `A resposta pode ter no máximo ${REVIEW_REPLY_MAX_LENGTH} caracteres.`,
    );
  }

  return null;
}

export async function submitReviewReplyAction(
  _prevState: ActionResult<ReviewDto> | null,
  formData: FormData,
): Promise<ActionResult<ReviewDto>> {
  const establishmentId = formData.get('establishmentId');
  const reviewId = formData.get('reviewId');
  const replyText = formData.get('replyText');

  if (typeof establishmentId !== 'string' || establishmentId.length === 0) {
    return actionFailure('Estabelecimento inválido.');
  }

  if (typeof reviewId !== 'string' || reviewId.length === 0) {
    return actionFailure('Avaliação inválida.');
  }

  if (typeof replyText !== 'string') {
    return actionFailure('Escreva uma resposta antes de publicar.');
  }

  const validationError = validateReplyText(replyText);
  if (validationError) {
    return validationError;
  }

  return replyToReview({
    establishmentId,
    reviewId,
    replyText: replyText.trim(),
  });
}

export async function updateReviewReplyAction(
  _prevState: ActionResult<ReviewDto> | null,
  formData: FormData,
): Promise<ActionResult<ReviewDto>> {
  const establishmentId = formData.get('establishmentId');
  const reviewId = formData.get('reviewId');
  const replyText = formData.get('replyText');

  if (typeof establishmentId !== 'string' || establishmentId.length === 0) {
    return actionFailure('Estabelecimento inválido.');
  }

  if (typeof reviewId !== 'string' || reviewId.length === 0) {
    return actionFailure('Avaliação inválida.');
  }

  if (typeof replyText !== 'string') {
    return actionFailure('Escreva uma resposta antes de salvar.');
  }

  const validationError = validateReplyText(replyText);
  if (validationError) {
    return validationError;
  }

  return updateReviewReply({
    establishmentId,
    reviewId,
    replyText: replyText.trim(),
  });
}

export async function removeReviewReplyAction(
  establishmentId: string,
  reviewId: string,
): Promise<ActionResult<void>> {
  if (!establishmentId || !reviewId) {
    return actionFailure('Dados inválidos para remover a resposta.');
  }

  try {
    return await removeReviewReply({ establishmentId, reviewId });
  } catch (error) {
    if (error instanceof BackendFetchError) {
      return actionFailure(reviewErrorMessages.removeReply, {
        reason: error.reason,
      });
    }

    throw error;
  }
}

export async function reportReviewAction(
  _prevState: ActionResult<ReviewReportDto> | null,
  formData: FormData,
): Promise<ActionResult<ReviewReportDto>> {
  const establishmentId = formData.get('establishmentId');
  const reviewId = formData.get('reviewId');
  const reason = formData.get('reason');
  const description = formData.get('description');

  if (typeof establishmentId !== 'string' || establishmentId.length === 0) {
    return actionFailure('Estabelecimento inválido.');
  }

  if (typeof reviewId !== 'string' || reviewId.length === 0) {
    return actionFailure('Avaliação inválida.');
  }

  if (
    reason !== 'OFFENSIVE' &&
    reason !== 'FAKE_OR_SPAM' &&
    reason !== 'NOT_A_CUSTOMER' &&
    reason !== 'OTHER'
  ) {
    return actionFailure('Selecione um motivo para a denúncia.');
  }

  const trimmedDescription =
    typeof description === 'string' && description.trim().length > 0
      ? description.trim()
      : undefined;

  return reportReview({
    establishmentId,
    reviewId,
    reason,
    description: trimmedDescription,
  });
}
