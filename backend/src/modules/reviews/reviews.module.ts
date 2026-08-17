import { Module } from '@nestjs/common';

import { EstablishmentOwnersModule } from '~/modules/establishment-owners/establishment-owners.module';
import { EstablishmentsModule } from '~/modules/establishments/establishments.module';
import { GetEstablishmentReviewSummaryUseCase } from '~/modules/reviews/application/get-establishment-review-summary.use-case';
import { ListEstablishmentReviewsUseCase } from '~/modules/reviews/application/list-establishment-reviews.use-case';
import { RemoveReviewReplyUseCase } from '~/modules/reviews/application/remove-review-reply.use-case';
import { ReplyToReviewUseCase } from '~/modules/reviews/application/reply-to-review.use-case';
import { ReportReviewUseCase } from '~/modules/reviews/application/report-review.use-case';
import { UpdateReviewReplyUseCase } from '~/modules/reviews/application/update-review-reply.use-case';
import { ReviewReportRepository } from '~/modules/reviews/domain/review-report-repository.port';
import { ReviewRepository } from '~/modules/reviews/domain/review-repository.port';
import { DrizzleReviewReportRepository } from '~/modules/reviews/infra/drizzle-review-report.repository';
import { DrizzleReviewRepository } from '~/modules/reviews/infra/drizzle-review.repository';
import { ReviewsController } from '~/modules/reviews/infra/reviews.controller';

@Module({
  imports: [EstablishmentOwnersModule, EstablishmentsModule],
  controllers: [ReviewsController],
  providers: [
    ListEstablishmentReviewsUseCase,
    GetEstablishmentReviewSummaryUseCase,
    ReplyToReviewUseCase,
    UpdateReviewReplyUseCase,
    RemoveReviewReplyUseCase,
    ReportReviewUseCase,
    {
      provide: ReviewRepository,
      useClass: DrizzleReviewRepository,
    },
    {
      provide: ReviewReportRepository,
      useClass: DrizzleReviewReportRepository,
    },
  ],
})
export class ReviewsModule {}
