import type { ExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import {
  PROGRAMMING_VALIDATION_INVALID_SESSION,
  PROGRAMMING_VALIDATION_NO_FILMS,
  PROGRAMMING_VALIDATION_NO_SESSIONS,
  PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK,
  ProgrammingResultValidator,
} from '~/modules/cinema-agenda/domain/extraction/programming-result-validator';

describe('ProgrammingResultValidator', () => {
  const weekStart = '2026-08-10';
  const validator = new ProgrammingResultValidator();

  function programmingWith(
    sessions: ExtractedProgramming['films'][number]['sessions'],
    title = 'Filme A',
  ): ExtractedProgramming {
    return {
      films: [
        {
          title,
          synopsis: null,
          durationMinutes: null,
          ageRating: null,
          ticketUrl: null,
          posterUrl: null,
          sessions,
        },
      ],
    };
  }

  const validSession = {
    date: '2026-08-12',
    startTime: '19:00',
    room: null,
    format: null,
    priceFullCents: null,
    priceHalfCents: null,
  };

  it('accepts programming with at least one session inside the week', () => {
    const result = validator.validate(programmingWith([validSession]), weekStart);

    expect(result).toEqual({ valid: true });
  });

  it('accepts seconds in the start time', () => {
    const result = validator.validate(
      programmingWith([{ ...validSession, startTime: '19:00:00' }]),
      weekStart,
    );

    expect(result).toEqual({ valid: true });
  });

  it('rejects programming without films', () => {
    const result = validator.validate({ films: [] }, weekStart);

    expect(result).toEqual({
      valid: false,
      reason: PROGRAMMING_VALIDATION_NO_FILMS,
    });
  });

  it('rejects programming whose films have no sessions', () => {
    const result = validator.validate(programmingWith([]), weekStart);

    expect(result).toEqual({
      valid: false,
      reason: PROGRAMMING_VALIDATION_NO_SESSIONS,
    });
  });

  it('rejects sessions before the week start', () => {
    const result = validator.validate(
      programmingWith([{ ...validSession, date: '2026-08-09' }]),
      weekStart,
    );

    expect(result).toEqual({
      valid: false,
      reason: PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK,
    });
  });

  it('rejects sessions after the week end', () => {
    const result = validator.validate(
      programmingWith([{ ...validSession, date: '2026-08-17' }]),
      weekStart,
    );

    expect(result).toEqual({
      valid: false,
      reason: PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK,
    });
  });

  it.each([
    ['12/08/2026', '19:00'],
    ['2026-08-12', '25:00'],
    ['2026-08-12', '7h'],
    ['2026-08-12', ''],
  ])('rejects malformed date %s or time %s', (date, startTime) => {
    const result = validator.validate(
      programmingWith([{ ...validSession, date, startTime }]),
      weekStart,
    );

    expect(result).toEqual({
      valid: false,
      reason: PROGRAMMING_VALIDATION_INVALID_SESSION,
    });
  });

  it('rejects films with a blank title', () => {
    const result = validator.validate(
      programmingWith([validSession], '   '),
      weekStart,
    );

    expect(result).toEqual({
      valid: false,
      reason: PROGRAMMING_VALIDATION_INVALID_SESSION,
    });
  });
});
