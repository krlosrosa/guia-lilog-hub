import { z } from 'zod';

import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { ReviewRating } from '~/modules/reviews/domain/review-rating.vo';
import {
  REVIEW_ALREADY_ANSWERED_REASON,
  REVIEW_REPLY_INVALID_REASON,
  REVIEW_REPLY_NOT_FOUND_REASON,
} from '~/modules/reviews/domain/review-reason-codes';

const ReplyTextSchema = z
  .string()
  .trim()
  .min(1, { message: 'Reply text is required' })
  .max(1000, { message: 'Reply text must be at most 1000 characters' });

export interface IEstablishmentReviewEntityProps extends BaseEntityProps {
  establishmentId: string;
  rating: number;
  comment?: string | null;
  authorDisplayName: string;
  authorContact?: string | null;
  replyText?: string | null;
  repliedAt?: Date | null;
  replyUpdatedAt?: Date | null;
  hasPendingReport?: boolean;
}

export type EstablishmentReviewReplyResult =
  | { ok: true }
  | { ok: false; reason: typeof REVIEW_ALREADY_ANSWERED_REASON }
  | { ok: false; reason: typeof REVIEW_REPLY_NOT_FOUND_REASON }
  | { ok: false; reason: typeof REVIEW_REPLY_INVALID_REASON };

export class EstablishmentReview extends BaseEntity<IEstablishmentReviewEntityProps> {
  private readonly _establishmentId: string;
  private readonly _rating: ReviewRating;
  private readonly _comment: string | null;
  private readonly _authorDisplayName: string;
  private readonly _authorContact: string | null;
  private _replyText: string | null;
  private _repliedAt: Date | null;
  private _replyUpdatedAt: Date | null;
  private _hasPendingReport: boolean;

  constructor(props: IEstablishmentReviewEntityProps) {
    super(props);
    this._establishmentId = props.establishmentId;
    this._rating = ReviewRating.create(props.rating);
    this._comment = props.comment ?? null;
    this._authorDisplayName = props.authorDisplayName;
    this._authorContact = props.authorContact ?? null;
    this._replyText = props.replyText ?? null;
    this._repliedAt = props.repliedAt ?? null;
    this._replyUpdatedAt = props.replyUpdatedAt ?? null;
    this._hasPendingReport = props.hasPendingReport ?? false;
  }

  get establishmentId(): string {
    return this._establishmentId;
  }

  get rating(): number {
    return this._rating.toNumber();
  }

  get comment(): string | null {
    return this._comment;
  }

  get authorDisplayName(): string {
    return this._authorDisplayName;
  }

  get authorContact(): string | null {
    return this._authorContact;
  }

  get replyText(): string | null {
    return this._replyText;
  }

  get repliedAt(): Date | null {
    return this._repliedAt;
  }

  get replyUpdatedAt(): Date | null {
    return this._replyUpdatedAt;
  }

  get hasPendingReport(): boolean {
    return this._hasPendingReport;
  }

  get hasReply(): boolean {
    return this._replyText !== null;
  }

  reply(rawText: string): EstablishmentReviewReplyResult {
    if (this.hasReply) {
      return { ok: false, reason: REVIEW_ALREADY_ANSWERED_REASON };
    }

    const parsed = ReplyTextSchema.safeParse(rawText);
    if (!parsed.success) {
      return { ok: false, reason: REVIEW_REPLY_INVALID_REASON };
    }

    const now = new Date();
    this._replyText = parsed.data;
    this._repliedAt = now;
    this._replyUpdatedAt = now;
    this._updatedAt = now;
    return { ok: true };
  }

  editReply(rawText: string): EstablishmentReviewReplyResult {
    if (!this.hasReply) {
      return { ok: false, reason: REVIEW_REPLY_NOT_FOUND_REASON };
    }

    const parsed = ReplyTextSchema.safeParse(rawText);
    if (!parsed.success) {
      return { ok: false, reason: REVIEW_REPLY_INVALID_REASON };
    }

    const now = new Date();
    this._replyText = parsed.data;
    this._replyUpdatedAt = now;
    this._updatedAt = now;
    return { ok: true };
  }

  removeReply(): EstablishmentReviewReplyResult {
    if (!this.hasReply) {
      return { ok: false, reason: REVIEW_REPLY_NOT_FOUND_REASON };
    }

    const now = new Date();
    this._replyText = null;
    this._repliedAt = null;
    this._replyUpdatedAt = null;
    this._updatedAt = now;
    return { ok: true };
  }
}
