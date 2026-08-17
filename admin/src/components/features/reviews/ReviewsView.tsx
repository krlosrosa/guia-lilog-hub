'use client';

import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2, Star } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';

import {
  getEstablishmentReviewSummary,
  listEstablishmentReviews,
  removeReviewReplyAction,
} from '~/actions/reviews.actions';
import { ReviewCard } from '~/components/features/reviews/ReviewCard';
import { ReviewFilterBar } from '~/components/features/reviews/ReviewFilterBar';
import { ReviewReplyForm } from '~/components/features/reviews/ReviewReplyForm';
import { ReviewReportDialog } from '~/components/features/reviews/ReviewReportDialog';
import { ReviewReputationSummary } from '~/components/features/reviews/ReviewReputationSummary';
import { ReviewStarDistribution } from '~/components/features/reviews/ReviewStarDistribution';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { CityContextChip } from '~/features/establishment-owner/city-context-chip';
import {
  buildDefaultReviewFilters,
  hasActiveReviewFilters,
  isEmptyReviewSummary,
} from '~/features/reviews/review.helpers';
import type {
  ReviewDto,
  ReviewFiltersState,
  ReviewsPageData,
} from '~/features/reviews/review.types';
import { track } from '~/lib/analytics/track';
import { cn } from '~/lib/utils';

const EMPTY_SUMMARY = {
  average: null,
  total: 0,
  unanswered: 0,
  distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
} as const;

type ReviewsViewProps = ReviewsPageData & {
  cityName: string;
  stateCode: string;
};

type ActiveReplyState =
  | { reviewId: string; mode: 'create' | 'edit' }
  | null;

export function ReviewsView({
  establishments,
  initialEstablishmentId,
  cityName,
  stateCode,
}: ReviewsViewProps) {
  const queryClient = useQueryClient();
  const [, startTransition] = useTransition();

  const [selectedEstablishmentId, setSelectedEstablishmentId] = useState(
    initialEstablishmentId ?? establishments[0]?.id ?? '',
  );
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<ReviewFiltersState>(
    buildDefaultReviewFilters(),
  );
  const [activeReply, setActiveReply] = useState<ActiveReplyState>(null);
  const [reportReviewTarget, setReportReviewTarget] = useState<ReviewDto | null>(
    null,
  );
  const [removeReplyTarget, setRemoveReplyTarget] = useState<ReviewDto | null>(
    null,
  );
  const [removeReplyError, setRemoveReplyError] = useState<string | null>(null);
  const [isRemovingReply, setIsRemovingReply] = useState(false);
  const viewTrackedEstablishmentRef = useRef<string | null>(null);

  const queryReplyStatus =
    filters.replyStatus === 'ALL' ? undefined : filters.replyStatus;
  const queryRating = filters.rating === 'ALL' ? undefined : filters.rating;

  const summaryQuery = useQuery({
    queryKey: ['owner-reviews-summary', selectedEstablishmentId],
    queryFn: () => getEstablishmentReviewSummary(selectedEstablishmentId),
    enabled: Boolean(selectedEstablishmentId),
  });

  const reviewsQuery = useQuery({
    queryKey: [
      'owner-reviews',
      selectedEstablishmentId,
      page,
      queryReplyStatus,
      queryRating,
      filters.sortOrder,
    ],
    queryFn: () =>
      listEstablishmentReviews({
        establishmentId: selectedEstablishmentId,
        page,
        limit: 20,
        replyStatus: queryReplyStatus,
        rating: queryRating,
        sortOrder: filters.sortOrder,
      }),
    enabled: Boolean(selectedEstablishmentId),
    placeholderData: keepPreviousData,
  });

  const reviews = reviewsQuery.data?.data ?? [];
  const meta = reviewsQuery.data?.meta;
  const summary = summaryQuery.data;
  const showEstablishmentSelector = establishments.length > 1;
  const hasLoadError = summaryQuery.isError || reviewsQuery.isError;
  const isInitialLoading =
    (summaryQuery.isLoading || reviewsQuery.isLoading) && !summary && reviews.length === 0;

  const isTrulyEmpty = useMemo(() => {
    if (!summary || hasActiveReviewFilters(filters)) {
      return false;
    }

    return isEmptyReviewSummary(summary);
  }, [summary, filters]);

  const isFilterEmpty =
    !isTrulyEmpty &&
    !hasLoadError &&
    !reviewsQuery.isLoading &&
    reviews.length === 0 &&
    hasActiveReviewFilters(filters);

  useEffect(() => {
    if (!summary || summaryQuery.isLoading) {
      return;
    }

    if (viewTrackedEstablishmentRef.current === selectedEstablishmentId) {
      return;
    }

    track('owner_reviews_viewed', {
      review_state: isEmptyReviewSummary(summary) ? 'empty' : 'with_reviews',
    });
    viewTrackedEstablishmentRef.current = selectedEstablishmentId;
  }, [summary, summaryQuery.isLoading, selectedEstablishmentId]);

  function invalidateReviewQueries() {
    void queryClient.invalidateQueries({
      queryKey: ['owner-reviews', selectedEstablishmentId],
    });
    void queryClient.invalidateQueries({
      queryKey: ['owner-reviews-summary', selectedEstablishmentId],
    });
  }

  function handleReplySuccess(review: ReviewDto) {
    if (activeReply?.mode === 'create') {
      track('owner_review_reply_submitted', {
        review_rating: review.rating,
      });
    } else {
      track('owner_review_reply_updated', {});
    }

    setActiveReply(null);
    invalidateReviewQueries();
  }

  async function handleConfirmRemoveReply() {
    if (!removeReplyTarget) {
      return;
    }

    setIsRemovingReply(true);
    setRemoveReplyError(null);

    const result = await removeReviewReplyAction(
      selectedEstablishmentId,
      removeReplyTarget.id,
    );

    setIsRemovingReply(false);

    if (!result.ok) {
      setRemoveReplyError(result.error.message);
      return;
    }

    track('owner_review_reply_updated', {});
    setRemoveReplyTarget(null);
    setActiveReply(null);
    invalidateReviewQueries();
  }

  function handleClearFilters() {
    setFilters(buildDefaultReviewFilters());
    setPage(1);
  }

  if (!selectedEstablishmentId && establishments.length === 0) {
    return (
      <div className="dashboard-enter space-y-5" data-testid="reviews-view">
        <header className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <CityContextChip cityName={cityName} stateCode={stateCode} />
          <h1 className="mt-2 text-xl font-bold text-foreground sm:text-2xl">
            Avaliações
          </h1>
        </header>
        <Alert>
          <AlertTitle>Nenhum estabelecimento encontrado</AlertTitle>
          <AlertDescription>
            Cadastre um estabelecimento para acompanhar avaliações de clientes.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const resolvedSummary = summary ?? EMPTY_SUMMARY;

  return (
    <div className="dashboard-enter space-y-5" data-testid="reviews-view">
      <header className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <CityContextChip cityName={cityName} stateCode={stateCode} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Star
                className="h-4 w-4 shrink-0 text-[var(--color-accent-default)]"
                aria-hidden="true"
              />
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Avaliações
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Acompanhe a reputação do seu negócio e responda aos clientes.
            </p>
          </div>
        </div>

        {showEstablishmentSelector ? (
          <div className="w-full shrink-0 sm:w-[220px]">
            <label htmlFor="reviews-establishment-select" className="sr-only">
              Estabelecimento
            </label>
            <Select
              value={selectedEstablishmentId}
              onValueChange={(value) => {
                setSelectedEstablishmentId(value);
                setPage(1);
                setActiveReply(null);
              }}
            >
              <SelectTrigger
                id="reviews-establishment-select"
                className="h-9 text-xs"
                data-testid="reviews-establishment-select"
              >
                <SelectValue placeholder="Estabelecimento" />
              </SelectTrigger>
              <SelectContent>
                {establishments.map((establishment) => (
                  <SelectItem key={establishment.id} value={establishment.id}>
                    {establishment.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </header>

      {hasLoadError ? (
        <Alert variant="destructive" role="alert" data-testid="reviews-error-state">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Não foi possível carregar as avaliações</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>
              Verifique sua conexão ou tente novamente em instantes. Seus dados
              permanecem seguros.
            </p>
            <Button
              type="button"
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => {
                void summaryQuery.refetch();
                void reviewsQuery.refetch();
              }}
            >
              Tentar novamente
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {!hasLoadError ? (
        <>
          <section aria-labelledby="reviews-reputation-heading">
            <h2 id="reviews-reputation-heading" className="sr-only">
              Resumo de reputação
            </h2>
            <Card className="owner-stat-card overflow-hidden rounded-xl p-0 shadow-sm">
              <div className="grid grid-cols-1 lg:grid-cols-[11rem_minmax(0,1fr)]">
                <ReviewReputationSummary
                  summary={resolvedSummary}
                  embedded
                  className="border-b border-border/60 p-4 lg:border-b-0 lg:border-r"
                />
                <ReviewStarDistribution
                  summary={resolvedSummary}
                  embedded
                  className="p-4"
                />
              </div>
            </Card>
          </section>

          {!isTrulyEmpty ? (
            <ReviewFilterBar
              filters={filters}
              onFiltersChange={(nextFilters) => {
                setFilters(nextFilters);
                setPage(1);
              }}
              onFilterApplied={(filterKey) => {
                track('owner_review_filter_applied', {
                  review_filter: filterKey,
                });
              }}
            />
          ) : null}

          {isInitialLoading ? (
            <div
              className="flex flex-col items-center justify-center rounded-xl border border-border/80 bg-card py-10"
              data-testid="reviews-loading-state"
            >
              <Loader2
                className="h-6 w-6 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm text-muted-foreground">
                Carregando avaliações...
              </p>
            </div>
          ) : null}

          {isTrulyEmpty ? (
            <div
              className="rounded-xl border border-dashed border-border/80 bg-card px-5 py-10 text-center"
              data-testid="reviews-empty-state"
            >
              <Star
                className="mx-auto h-8 w-8 text-muted-foreground/40"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-semibold text-foreground">
                Ainda não há avaliações
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Quando clientes avaliarem seu negócio, elas aparecerão aqui para
                você responder.
              </p>
            </div>
          ) : null}

          {isFilterEmpty ? (
            <div
              className="rounded-xl border border-dashed border-border/80 bg-card px-5 py-10 text-center"
              data-testid="reviews-filter-empty-state"
            >
              <p className="text-sm font-semibold text-foreground">
                Nenhuma avaliação encontrada
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Ajuste os filtros ou limpe a busca para ver todas as avaliações.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-3 h-9"
                onClick={handleClearFilters}
              >
                Limpar filtros
              </Button>
            </div>
          ) : null}

          {!isTrulyEmpty && !isFilterEmpty && !isInitialLoading ? (
            <section aria-label="Lista de avaliações" className="space-y-3">
              {reviews.map((review) => {
                const isReplying =
                  activeReply?.reviewId === review.id &&
                  activeReply.mode === 'create';
                const isEditing =
                  activeReply?.reviewId === review.id &&
                  activeReply.mode === 'edit';

                return (
                  <ReviewCard
                    key={review.id}
                    review={review}
                    actions={
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                        disabled={review.hasPendingReport}
                        onClick={() => setReportReviewTarget(review)}
                        data-testid={`review-report-button-${review.id}`}
                      >
                        Denunciar
                      </Button>
                    }
                    replyActions={
                      isReplying || isEditing ? (
                        <ReviewReplyForm
                          establishmentId={selectedEstablishmentId}
                          review={review}
                          mode={activeReply.mode}
                          onSuccess={handleReplySuccess}
                          onCancel={() => setActiveReply(null)}
                        />
                      ) : review.replyText ? (
                        <>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() =>
                              setActiveReply({ reviewId: review.id, mode: 'edit' })
                            }
                          >
                            Editar resposta
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => setRemoveReplyTarget(review)}
                          >
                            Remover resposta
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="h-8 text-xs font-semibold"
                            onClick={() =>
                              setActiveReply({ reviewId: review.id, mode: 'create' })
                            }
                            data-testid={`review-reply-button-${review.id}`}
                          >
                            Responder publicamente
                          </Button>
                          <p className="text-[10px] text-muted-foreground">
                            Sua resposta será exibida publicamente na vitrine quando
                            essa funcionalidade estiver disponível.
                          </p>
                        </>
                      )
                    }
                  />
                );
              })}
            </section>
          ) : null}

          {!isTrulyEmpty && !isFilterEmpty && meta && meta.totalPages > 1 ? (
            <div
              className={cn(
                'flex flex-col gap-2 rounded-xl border border-border/80 bg-card px-3 py-2.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between',
              )}
            >
              <span>
                Exibindo {reviews.length} de {meta.total} avaliações
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-8"
                  disabled={meta.page <= 1 || reviewsQuery.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Anterior
                </Button>
                <span className="min-w-[2rem] text-center text-xs font-bold text-foreground">
                  {meta.page}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-8"
                  disabled={
                    meta.page >= meta.totalPages || reviewsQuery.isFetching
                  }
                  onClick={() => setPage((current) => current + 1)}
                >
                  Próximo
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {reportReviewTarget ? (
        <ReviewReportDialog
          open={Boolean(reportReviewTarget)}
          onOpenChange={(open) => {
            if (!open) {
              setReportReviewTarget(null);
            }
          }}
          establishmentId={selectedEstablishmentId}
          review={reportReviewTarget}
          onSuccess={() => {
            invalidateReviewQueries();
          }}
        />
      ) : null}

      <Dialog
        open={Boolean(removeReplyTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRemoveReplyTarget(null);
            setRemoveReplyError(null);
          }
        }}
      >
        <DialogContent data-testid="review-remove-dialog">
          <DialogHeader>
            <DialogTitle>Remover resposta publicada?</DialogTitle>
            <DialogDescription>
              A avaliação voltará ao status &quot;Aguardando resposta&quot;. Esta ação
              não pode ser desfeita automaticamente.
            </DialogDescription>
          </DialogHeader>

          {removeReplyError ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{removeReplyError}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => setRemoveReplyTarget(null)}
              disabled={isRemovingReply}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-[44px]"
              disabled={isRemovingReply}
              onClick={() => {
                startTransition(() => {
                  void handleConfirmRemoveReply();
                });
              }}
            >
              {isRemovingReply ? 'Removendo...' : 'Remover resposta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
