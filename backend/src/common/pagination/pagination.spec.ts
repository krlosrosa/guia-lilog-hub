import {
  buildPaginatedResult,
  normalizePagination,
} from '~/common/pagination/pagination';

describe('normalizePagination', () => {
  it('defaults to page 1 and limit 20', () => {
    expect(normalizePagination()).toEqual({ page: 1, limit: 20 });
  });

  it('caps limit at 100', () => {
    expect(normalizePagination(1, 250)).toEqual({ page: 1, limit: 100 });
  });
});

describe('buildPaginatedResult', () => {
  it('computes totalPages from total and limit', () => {
    const result = buildPaginatedResult(['a', 'b'], 25, 2, 10);
    expect(result.meta.totalPages).toBe(3);
    expect(result.meta.page).toBe(2);
  });
});
