vi.mock('server-only', () => ({}));

const {
  mockAssertEstablishmentOwner,
  mockApiGet,
  mockApiMutateJson,
  mockListEstablishments,
  mockRevalidatePath,
} = vi.hoisted(() => ({
  mockAssertEstablishmentOwner: vi.fn(),
  mockApiGet: vi.fn(),
  mockApiMutateJson: vi.fn(),
  mockListEstablishments: vi.fn(),
  mockRevalidatePath: vi.fn(),
}));

vi.mock('~/lib/assert-role', () => ({
  assertEstablishmentOwner: mockAssertEstablishmentOwner,
}));

vi.mock('~/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('~/lib/api-client')>(
    '~/lib/api-client',
  );
  return {
    ...actual,
    apiClient: { get: mockApiGet },
    apiMutateJson: mockApiMutateJson,
  };
});

vi.mock('next/cache', () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock('~/actions/establishments.actions', () => ({
  listEstablishments: mockListEstablishments,
}));

describe('reviews.actions', () => {
  let listEstablishmentReviews: typeof import('~/actions/reviews.actions').listEstablishmentReviews;
  let getEstablishmentReviewSummary: typeof import('~/actions/reviews.actions').getEstablishmentReviewSummary;
  let prefetchReviewsPage: typeof import('~/actions/reviews.actions').prefetchReviewsPage;
  let replyToReview: typeof import('~/actions/reviews.actions').replyToReview;
  let reportReview: typeof import('~/actions/reviews.actions').reportReview;
  let submitReviewReplyAction: typeof import('~/actions/reviews.actions').submitReviewReplyAction;

  beforeAll(async () => {
    const mod = await import('~/actions/reviews.actions');
    listEstablishmentReviews = mod.listEstablishmentReviews;
    getEstablishmentReviewSummary = mod.getEstablishmentReviewSummary;
    prefetchReviewsPage = mod.prefetchReviewsPage;
    replyToReview = mod.replyToReview;
    reportReview = mod.reportReview;
    submitReviewReplyAction = mod.submitReviewReplyAction;
  });

  beforeEach(() => {
    mockAssertEstablishmentOwner.mockResolvedValue({
      sub: 'owner-user',
      email: 'owner@example.com',
      role: 'ESTABLISHMENT_OWNER',
    });
    mockApiGet.mockReset();
    mockApiMutateJson.mockReset();
    mockListEstablishments.mockReset();
    mockRevalidatePath.mockReset();
  });

  it('listEstablishmentReviews fetches paginated reviews with filters', async () => {
    mockApiGet.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });

    await listEstablishmentReviews({
      establishmentId: 'est-1',
      page: 2,
      replyStatus: 'UNANSWERED',
      rating: 5,
      sortOrder: 'asc',
    });

    expect(mockApiGet).toHaveBeenCalledWith(
      '/v1/establishments/est-1/reviews?page=2&limit=20&replyStatus=UNANSWERED&rating=5&sortOrder=asc',
    );
  });

  it('getEstablishmentReviewSummary unwraps summary payload', async () => {
    mockApiGet.mockResolvedValue({
      summary: {
        average: 4.3,
        total: 10,
        unanswered: 2,
        distribution: { '1': 0, '2': 1, '3': 1, '4': 3, '5': 5 },
      },
    });

    const summary = await getEstablishmentReviewSummary('est-1');

    expect(mockApiGet).toHaveBeenCalledWith(
      '/v1/establishments/est-1/reviews/summary',
    );
    expect(summary.average).toBe(4.3);
    expect(summary.unanswered).toBe(2);
  });

  it('prefetchReviewsPage resolves initial establishment', async () => {
    mockListEstablishments.mockResolvedValue({
      data: [
        { id: 'est-1', name: 'Loja A' },
        { id: 'est-2', name: 'Loja B' },
      ],
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });

    const pageData = await prefetchReviewsPage('est-2');

    expect(pageData.initialEstablishmentId).toBe('est-2');
    expect(pageData.establishments).toHaveLength(2);
  });

  it('replyToReview revalidates path on success', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 201,
      data: {
        review: {
          id: 'rev-1',
          rating: 5,
          comment: 'Ótimo',
          authorDisplayName: 'Cliente',
          createdAt: '2026-08-01T00:00:00.000Z',
          replyText: 'Obrigado!',
          repliedAt: '2026-08-02T00:00:00.000Z',
          replyUpdatedAt: '2026-08-02T00:00:00.000Z',
          hasPendingReport: false,
        },
      },
    });

    const result = await replyToReview({
      establishmentId: 'est-1',
      reviewId: 'rev-1',
      replyText: 'Obrigado!',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.replyText).toBe('Obrigado!');
    }
    expect(mockRevalidatePath).toHaveBeenCalledWith('/avaliacoes');
  });

  it('replyToReview maps 409 already answered to action failure', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'REVIEW_ALREADY_ANSWERED' },
    });

    const result = await replyToReview({
      establishmentId: 'est-1',
      reviewId: 'rev-1',
      replyText: 'Obrigado!',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('REVIEW_ALREADY_ANSWERED');
      expect(result.error.message).toMatch(/já possui uma resposta/i);
    }
  });

  it('reportReview maps pending report conflict', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'REVIEW_REPORT_ALREADY_PENDING' },
    });

    const result = await reportReview({
      establishmentId: 'est-1',
      reviewId: 'rev-1',
      reason: 'OFFENSIVE',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('REVIEW_REPORT_ALREADY_PENDING');
    }
  });

  it('submitReviewReplyAction validates empty reply locally', async () => {
    const formData = new FormData();
    formData.set('establishmentId', 'est-1');
    formData.set('reviewId', 'rev-1');
    formData.set('replyText', '   ');

    const result = await submitReviewReplyAction(null, formData);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toMatch(/escreva uma resposta/i);
    }
    expect(mockApiMutateJson).not.toHaveBeenCalled();
  });
});
