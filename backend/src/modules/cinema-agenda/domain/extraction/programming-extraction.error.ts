import { CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON } from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import type { ProgrammingValidationReason } from '~/modules/cinema-agenda/domain/extraction/programming-result-validator';

export class ProgrammingExtractionFailedError extends Error {
  constructor(
    readonly reason: ProgrammingValidationReason,
    options?: { cause?: unknown },
  ) {
    super(`Cinema programming extraction failed: ${reason}`, options);
    this.name = 'ProgrammingExtractionFailedError';
  }
}

export class CollectionQuotaExceededDuringRunError extends Error {
  readonly reason = CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON;

  constructor() {
    super('Cinema collection quota exceeded during run');
    this.name = 'CollectionQuotaExceededDuringRunError';
  }
}
