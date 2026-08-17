import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import type { CinemaAgendaHttpFailureReason } from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import {
  CINEMA_AGENDA_EMPTY_REASON,
  CINEMA_AGENDA_NOT_FOUND_REASON,
  CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
  CINEMA_AGENDA_WEEK_INVALID_REASON,
  CINEMA_ALREADY_EXISTS_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
  CINEMA_COLLECTION_RUN_NOT_FOUND_REASON,
  CINEMA_COLLECTION_URL_INVALID_REASON,
  CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON,
  CINEMA_NOT_FOUND_REASON,
  CINEMA_SESSION_OUT_OF_WEEK_REASON,
  CINEMA_TEMPLATE_NOT_PROPOSED_REASON,
  CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';

export function mapCinemaAgendaFailure(
  reason: CinemaAgendaHttpFailureReason | string,
):
  | ForbiddenException
  | NotFoundException
  | ConflictException
  | BadRequestException {
  if (reason === CINEMA_CITY_SCOPE_FORBIDDEN_REASON) {
    return new ForbiddenException({ reason });
  }

  if (
    reason === CINEMA_NOT_FOUND_REASON ||
    reason === CINEMA_AGENDA_NOT_FOUND_REASON ||
    reason === CINEMA_COLLECTION_RUN_NOT_FOUND_REASON ||
    reason === CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON
  ) {
    return new NotFoundException({ reason });
  }

  if (
    reason === CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON ||
    reason === CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON ||
    reason === CINEMA_ALREADY_EXISTS_REASON ||
    reason === CINEMA_TEMPLATE_NOT_PROPOSED_REASON
  ) {
    return new ConflictException({ reason });
  }

  if (
    reason === CINEMA_COLLECTION_URL_INVALID_REASON ||
    reason === CINEMA_AGENDA_WEEK_INVALID_REASON ||
    reason === CINEMA_SESSION_OUT_OF_WEEK_REASON ||
    reason === CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON ||
    reason === CINEMA_AGENDA_EMPTY_REASON
  ) {
    return new BadRequestException({ reason });
  }

  return new BadRequestException({ reason });
}
