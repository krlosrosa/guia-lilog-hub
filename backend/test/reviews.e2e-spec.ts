import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { CITY_CONTEXT_HEADER } from '~/common/city-context/city-context.constants';
import { calculateSkip } from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { City } from '~/modules/cities/domain/city.entity';
import {
  CityRepository,
  type ListCitiesQuery,
  type ListCitiesResult,
} from '~/modules/cities/domain/city-repository.port';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';
import {
  REVIEW_ALREADY_ANSWERED_REASON,
  REVIEW_NOT_FOUND_REASON,
  REVIEW_REPORT_ALREADY_PENDING_REASON,
} from '~/modules/reviews/domain/review-reason-codes';
import {
  ReviewReportRepository,
  type CreateReviewReportInput,
  type ReviewReportRecord,
} from '~/modules/reviews/domain/review-report-repository.port';
import {
  ReviewRepository,
  type ListReviewsQuery,
  type ReviewSummary,
} from '~/modules/reviews/domain/review-repository.port';

const OWNER_USER_ID = '33333333-3333-4333-8333-333333333333';
const OWNER_EMAIL = 'owner@example.com';
const OWNER_ID = '55555555-5555-4555-8555-555555555555';
const OTHER_OWNER_USER_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_OWNER_EMAIL = 'other.owner@example.com';
const OTHER_OWNER_ID = '66666666-6666-4666-8666-666666666666';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ESTABLISHMENT_ID = '77777777-7777-4777-8777-777777777777';
const OTHER_ESTABLISHMENT_ID = '88888888-8888-4888-8888-888888888888';
const REVIEW_ID = '99999999-9999-4999-8999-999999999999';

class InMemoryReviewRepository extends ReviewRepository {
  private readonly store = new Map<string, EstablishmentReview>();
  private readonly pendingReports = new Set<string>();

  seed(review: EstablishmentReview, pendingReport = false): void {
    this.store.set(review.id, review);
    if (pendingReport) {
      this.pendingReports.add(review.id);
    }
  }

  async listByEstablishment(
    query: ListReviewsQuery,
  ): Promise<{ items: EstablishmentReview[]; total: number }> {
    let items = [...this.store.values()].filter(
      (review) =>
        review.establishmentId === query.establishmentId && !review.deletedAt,
    );

    if (query.replyStatus === 'ANSWERED') {
      items = items.filter((review) => review.hasReply);
    } else if (query.replyStatus === 'UNANSWERED') {
      items = items.filter((review) => !review.hasReply);
    }

    if (query.rating !== undefined) {
      items = items.filter((review) => review.rating === query.rating);
    }

    items.sort((a, b) => {
      const diff = b.createdAt.getTime() - a.createdAt.getTime();
      return query.sortOrder === 'asc' ? -diff : diff;
    });

    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    items = items.slice(skip, skip + query.limit);

    return {
      items: items.map((review) =>
        new EstablishmentReview({
          id: review.id,
          establishmentId: review.establishmentId,
          rating: review.rating,
          comment: review.comment,
          authorDisplayName: review.authorDisplayName,
          authorContact: review.authorContact,
          replyText: review.replyText,
          repliedAt: review.repliedAt,
          replyUpdatedAt: review.replyUpdatedAt,
          hasPendingReport: this.pendingReports.has(review.id),
          createdAt: review.createdAt,
          updatedAt: review.updatedAt,
          deletedAt: review.deletedAt,
        }),
      ),
      total,
    };
  }

  async getSummary(establishmentId: string): Promise<ReviewSummary> {
    const items = [...this.store.values()].filter(
      (review) => review.establishmentId === establishmentId && !review.deletedAt,
    );

    const distribution: ReviewSummary['distribution'] = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };

    let unanswered = 0;
    let sum = 0;

    for (const review of items) {
      distribution[review.rating as 1 | 2 | 3 | 4 | 5] += 1;
      sum += review.rating;
      if (!review.hasReply) {
        unanswered += 1;
      }
    }

    return {
      average: items.length === 0 ? null : sum / items.length,
      total: items.length,
      unanswered,
      distribution,
    };
  }

  async findByIdForEstablishment(
    id: string,
    establishmentId: string,
  ): Promise<EstablishmentReview | null> {
    const review = this.store.get(id);
    if (!review || review.deletedAt || review.establishmentId !== establishmentId) {
      return null;
    }

    return new EstablishmentReview({
      id: review.id,
      establishmentId: review.establishmentId,
      rating: review.rating,
      comment: review.comment,
      authorDisplayName: review.authorDisplayName,
      authorContact: review.authorContact,
      replyText: review.replyText,
      repliedAt: review.repliedAt,
      replyUpdatedAt: review.replyUpdatedAt,
      hasPendingReport: this.pendingReports.has(review.id),
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      deletedAt: review.deletedAt,
    });
  }

  async saveReply(review: EstablishmentReview): Promise<void> {
    this.store.set(review.id, review);
  }

  markPendingReport(reviewId: string): void {
    this.pendingReports.add(reviewId);
  }
}

class InMemoryReviewReportRepository extends ReviewReportRepository {
  private readonly store = new Map<string, ReviewReportRecord>();

  constructor(private readonly reviews: InMemoryReviewRepository) {
    super();
  }

  async findPendingByReviewId(
    reviewId: string,
  ): Promise<ReviewReportRecord | null> {
    for (const report of this.store.values()) {
      if (report.reviewId === reviewId && report.status === 'PENDING') {
        return report;
      }
    }
    return null;
  }

  async create(input: CreateReviewReportInput): Promise<ReviewReportRecord> {
    const report: ReviewReportRecord = {
      id: `report-${input.reviewId}`,
      reviewId: input.reviewId,
      reportedByOwnerId: input.reportedByOwnerId,
      reason: input.reason,
      description: input.description ?? null,
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.store.set(report.id, report);
    this.reviews.markPendingReport(input.reviewId);
    return report;
  }
}

describe('Reviews (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let reviewRepository: InMemoryReviewRepository;
  let establishmentRepository: {
    findById: ReturnType<typeof vi.fn>;
  };

  const ownerHeaders = (userId = OWNER_USER_ID, email = OWNER_EMAIL) => ({
    Authorization: `Bearer ${jwtService.sign({ sub: userId, email, role: 'ESTABLISHMENT_OWNER' })}`,
    [CITY_CONTEXT_HEADER]: CITY_ID,
  });

  beforeAll(async () => {
    reviewRepository = new InMemoryReviewRepository();
    const reportRepository = new InMemoryReviewReportRepository(reviewRepository);

    establishmentRepository = {
      findById: vi.fn(async (id: string) => {
        if (id === ESTABLISHMENT_ID) {
          return new Establishment({
            id: ESTABLISHMENT_ID,
            ownerId: OWNER_ID,
            cityId: CITY_ID,
            name: 'Restaurante Teste',
            slug: 'restaurante-teste',
          });
        }
        if (id === OTHER_ESTABLISHMENT_ID) {
          return new Establishment({
            id: OTHER_ESTABLISHMENT_ID,
            ownerId: OTHER_OWNER_ID,
            cityId: CITY_ID,
            name: 'Outro Restaurante',
            slug: 'outro-restaurante',
          });
        }
        return null;
      }),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {},
        onModuleInit: async (): Promise<void> => undefined,
        onModuleDestroy: async (): Promise<void> => undefined,
      })
      .overrideProvider(UserRepository)
      .useValue({
        findById: vi.fn(async (id: string) =>
          id === OWNER_USER_ID
            ? new User({
                id: OWNER_USER_ID,
                email: OWNER_EMAIL,
                role: 'ESTABLISHMENT_OWNER',
              })
            : new User({
                id: OTHER_OWNER_USER_ID,
                email: OTHER_OWNER_EMAIL,
                role: 'ESTABLISHMENT_OWNER',
              }),
        ),
      })
      .overrideProvider(EstablishmentOwnerRepository)
      .useValue({
        findByUserId: vi.fn(async (userId: string) => {
          if (userId === OWNER_USER_ID) {
            return new EstablishmentOwner({
              id: OWNER_ID,
              userId: OWNER_USER_ID,
              name: 'Owner',
            });
          }
          if (userId === OTHER_OWNER_USER_ID) {
            return new EstablishmentOwner({
              id: OTHER_OWNER_ID,
              userId: OTHER_OWNER_USER_ID,
              name: 'Other Owner',
            });
          }
          return null;
        }),
      })
      .overrideProvider(CityRepository)
      .useValue({
        findById: vi.fn(async () =>
          new City({
            id: CITY_ID,
            name: 'Bauru',
            stateCode: 'SP',
            slug: 'bauru-sp',
            country: 'Brasil',
            isActive: true,
          }),
        ),
      })
      .overrideProvider(EstablishmentRepository)
      .useValue(establishmentRepository)
      .overrideProvider(ReviewRepository)
      .useValue(reviewRepository)
      .overrideProvider(ReviewReportRepository)
      .useValue(reportRepository)
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: (): boolean => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    jwtService = moduleRef.get(JwtService);

    reviewRepository.seed(
      new EstablishmentReview({
        id: REVIEW_ID,
        establishmentId: ESTABLISHMENT_ID,
        rating: 4,
        authorDisplayName: 'Maria',
        comment: 'Ótimo!',
        createdAt: new Date('2026-08-10T12:00:00.000Z'),
      }),
    );
    reviewRepository.seed(
      new EstablishmentReview({
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
        establishmentId: ESTABLISHMENT_ID,
        rating: 5,
        authorDisplayName: 'João',
        replyText: 'Obrigado!',
        repliedAt: new Date('2026-08-11T12:00:00.000Z'),
        createdAt: new Date('2026-08-09T12:00:00.000Z'),
      }),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists reviews and summary for the owner establishment', async () => {
    const listResponse = await request(app.getHttpServer())
      .get(`/api/v1/establishments/${ESTABLISHMENT_ID}/reviews`)
      .set(ownerHeaders())
      .expect(200);

    expect(listResponse.body.data).toHaveLength(2);
    expect(listResponse.body.meta.total).toBe(2);

    const summaryResponse = await request(app.getHttpServer())
      .get(`/api/v1/establishments/${ESTABLISHMENT_ID}/reviews/summary`)
      .set(ownerHeaders())
      .expect(200);

    expect(summaryResponse.body.summary.total).toBe(2);
    expect(summaryResponse.body.summary.unanswered).toBe(1);
  });

  it('filters unanswered reviews', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/establishments/${ESTABLISHMENT_ID}/reviews`)
      .query({ replyStatus: 'UNANSWERED' })
      .set(ownerHeaders())
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].replyText).toBeNull();
  });

  it('publishes, updates and removes a reply', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/establishments/${ESTABLISHMENT_ID}/reviews/${REVIEW_ID}/reply`)
      .set(ownerHeaders())
      .send({ replyText: 'Agradecemos a visita!' })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${ESTABLISHMENT_ID}/reviews/${REVIEW_ID}/reply`)
      .set(ownerHeaders())
      .send({ replyText: 'Agradecemos muito a visita!' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/establishments/${ESTABLISHMENT_ID}/reviews/${REVIEW_ID}/reply`)
      .set(ownerHeaders())
      .expect(204);
  });

  it('returns 409 when replying twice', async () => {
    const reviewId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    reviewRepository.seed(
      new EstablishmentReview({
        id: reviewId,
        establishmentId: ESTABLISHMENT_ID,
        rating: 3,
        authorDisplayName: 'Ana',
        replyText: 'Já respondida',
        repliedAt: new Date(),
      }),
    );

    const response = await request(app.getHttpServer())
      .post(`/api/v1/establishments/${ESTABLISHMENT_ID}/reviews/${reviewId}/reply`)
      .set(ownerHeaders())
      .send({ replyText: 'Nova resposta' })
      .expect(409);

    expect(response.body.reason).toBe(REVIEW_ALREADY_ANSWERED_REASON);
  });

  it('registers a report and blocks duplicate pending reports', async () => {
    const reviewId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    reviewRepository.seed(
      new EstablishmentReview({
        id: reviewId,
        establishmentId: ESTABLISHMENT_ID,
        rating: 1,
        authorDisplayName: 'Spam',
      }),
    );

    await request(app.getHttpServer())
      .post(`/api/v1/establishments/${ESTABLISHMENT_ID}/reviews/${reviewId}/report`)
      .set(ownerHeaders())
      .send({ reason: 'FAKE_OR_SPAM' })
      .expect(201);

    const duplicate = await request(app.getHttpServer())
      .post(`/api/v1/establishments/${ESTABLISHMENT_ID}/reviews/${reviewId}/report`)
      .set(ownerHeaders())
      .send({ reason: 'OTHER' })
      .expect(409);

    expect(duplicate.body.reason).toBe(REVIEW_REPORT_ALREADY_PENDING_REASON);
  });

  it('returns 403 for cross-owner establishment access', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/establishments/${OTHER_ESTABLISHMENT_ID}/reviews`)
      .set(ownerHeaders())
      .expect(403);

    expect(response.body.reason).toBe(ESTABLISHMENT_FORBIDDEN_REASON);
  });

  it('returns 404 for unknown review id', async () => {
    const response = await request(app.getHttpServer())
      .post(
        `/api/v1/establishments/${ESTABLISHMENT_ID}/reviews/00000000-0000-4000-8000-000000000099/reply`,
      )
      .set(ownerHeaders())
      .send({ replyText: 'Olá' })
      .expect(404);

    expect(response.body.reason).toBe(REVIEW_NOT_FOUND_REASON);
  });

  it('returns 404 for unknown establishment id', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/establishments/00000000-0000-4000-8000-000000000099/reviews`)
      .set(ownerHeaders())
      .expect(404);

    expect(response.body.reason).toBe(ESTABLISHMENT_NOT_FOUND_REASON);
  });
});
