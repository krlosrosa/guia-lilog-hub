import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import type {
  ReviewFiltersState,
  ReviewReplyStatusFilter,
  StarRating,
} from '~/features/reviews/review.types';

type ReviewFilterBarProps = {
  filters: ReviewFiltersState;
  onFiltersChange: (filters: ReviewFiltersState) => void;
  onFilterApplied?: (filterKey: 'unanswered' | 'answered' | 'rating' | 'sort') => void;
};

export function ReviewFilterBar({
  filters,
  onFiltersChange,
  onFilterApplied,
}: ReviewFilterBarProps) {
  function updateFilters(partial: Partial<ReviewFiltersState>) {
    onFiltersChange({ ...filters, ...partial });
  }

  return (
    <section
      className="flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-card px-3 py-2.5 shadow-sm"
      aria-label="Filtros de avaliações"
      data-component="ReviewFilterBar"
      data-testid="review-filter-bar"
    >
      <div>
        <label htmlFor="review-filter-status" className="sr-only">
          Status da resposta
        </label>
        <Select
          value={filters.replyStatus}
          onValueChange={(value) => {
            updateFilters({ replyStatus: value as ReviewReplyStatusFilter });
            if (value === 'UNANSWERED') {
              onFilterApplied?.('unanswered');
            } else if (value === 'ANSWERED') {
              onFilterApplied?.('answered');
            }
          }}
        >
          <SelectTrigger
            id="review-filter-status"
            className="h-9 w-full min-w-[148px] text-xs sm:w-[168px]"
          >
            <SelectValue placeholder="Status da resposta" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas</SelectItem>
            <SelectItem value="UNANSWERED">Não respondidas</SelectItem>
            <SelectItem value="ANSWERED">Respondidas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <label htmlFor="review-filter-rating" className="sr-only">
          Nota
        </label>
        <Select
          value={filters.rating === 'ALL' ? 'ALL' : String(filters.rating)}
          onValueChange={(value) => {
            updateFilters({
              rating: value === 'ALL' ? 'ALL' : (Number(value) as StarRating),
            });
            if (value !== 'ALL') {
              onFilterApplied?.('rating');
            }
          }}
        >
          <SelectTrigger
            id="review-filter-rating"
            className="h-9 w-full min-w-[132px] text-xs sm:w-[152px]"
          >
            <SelectValue placeholder="Nota" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas as notas</SelectItem>
            <SelectItem value="5">5 estrelas</SelectItem>
            <SelectItem value="4">4 estrelas</SelectItem>
            <SelectItem value="3">3 estrelas</SelectItem>
            <SelectItem value="2">2 estrelas</SelectItem>
            <SelectItem value="1">1 estrela</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <label htmlFor="review-filter-sort" className="sr-only">
          Ordenar
        </label>
        <Select
          value={filters.sortOrder}
          onValueChange={(value) => {
            updateFilters({
              sortOrder: value as ReviewFiltersState['sortOrder'],
            });
            onFilterApplied?.('sort');
          }}
        >
          <SelectTrigger
            id="review-filter-sort"
            className="h-9 w-full min-w-[132px] text-xs sm:w-[152px]"
          >
            <SelectValue placeholder="Ordenação" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">Mais recentes</SelectItem>
            <SelectItem value="asc">Mais antigas</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </section>
  );
}
