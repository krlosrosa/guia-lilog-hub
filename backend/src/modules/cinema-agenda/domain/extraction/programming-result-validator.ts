import type {
  ExtractedProgramming,
  ExtractedSession,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import { isSessionWithinWeek } from '~/modules/cinema-agenda/domain/cinema-week.util';

export const PROGRAMMING_VALIDATION_NO_FILMS = 'NO_FILMS' as const;
export const PROGRAMMING_VALIDATION_NO_SESSIONS = 'NO_SESSIONS' as const;
export const PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK =
  'SESSION_OUT_OF_WEEK' as const;
export const PROGRAMMING_VALIDATION_INVALID_SESSION = 'INVALID_SESSION' as const;

export type ProgrammingValidationReason =
  | typeof PROGRAMMING_VALIDATION_NO_FILMS
  | typeof PROGRAMMING_VALIDATION_NO_SESSIONS
  | typeof PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK
  | typeof PROGRAMMING_VALIDATION_INVALID_SESSION;

export type ProgrammingValidationResult =
  | { valid: true }
  | { valid: false; reason: ProgrammingValidationReason };

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const VALID: ProgrammingValidationResult = { valid: true };

function invalid(
  reason: ProgrammingValidationReason,
): ProgrammingValidationResult {
  return { valid: false, reason };
}

function hasBlankTitle(title: string): boolean {
  return title.trim().length === 0;
}

function validateSession(
  session: ExtractedSession,
  weekStart: string,
): ProgrammingValidationReason | null {
  if (!ISO_DATE_PATTERN.test(session.date) || !TIME_PATTERN.test(session.startTime)) {
    return PROGRAMMING_VALIDATION_INVALID_SESSION;
  }

  if (!isSessionWithinWeek(session.date, weekStart)) {
    return PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK;
  }

  return null;
}

export class ProgrammingResultValidator {
  validate(
    programming: ExtractedProgramming,
    weekStart: string,
  ): ProgrammingValidationResult {
    if (programming.films.length === 0) {
      return invalid(PROGRAMMING_VALIDATION_NO_FILMS);
    }

    let sessionsCount = 0;

    for (const film of programming.films) {
      if (hasBlankTitle(film.title)) {
        return invalid(PROGRAMMING_VALIDATION_INVALID_SESSION);
      }

      for (const session of film.sessions) {
        const sessionReason = validateSession(session, weekStart);
        if (sessionReason) {
          return invalid(sessionReason);
        }

        sessionsCount += 1;
      }
    }

    if (sessionsCount === 0) {
      return invalid(PROGRAMMING_VALIDATION_NO_SESSIONS);
    }

    return VALID;
  }
}
