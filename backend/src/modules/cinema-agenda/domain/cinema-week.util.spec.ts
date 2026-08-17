import { addDaysToIsoDate, currentWeekStartUtc, isMondayWeekStart } from '~/modules/cinema-agenda/domain/cinema-week.util';

describe('cinema-week.util', () => {
  describe('currentWeekStartUtc', () => {
    it('returns Monday for a Wednesday reference date', () => {
      const monday = currentWeekStartUtc(new Date('2026-08-12T15:00:00.000Z'));
      expect(monday).toBe('2026-08-10');
      expect(isMondayWeekStart(monday)).toBe(true);
    });

    it('returns same Monday when reference is already Monday', () => {
      const monday = currentWeekStartUtc(new Date('2026-08-10T08:00:00.000Z'));
      expect(monday).toBe('2026-08-10');
    });

    it('returns previous Monday when reference is Sunday', () => {
      const monday = currentWeekStartUtc(new Date('2026-08-16T20:00:00.000Z'));
      expect(monday).toBe('2026-08-10');
      expect(addDaysToIsoDate(monday, 6)).toBe('2026-08-16');
    });
  });
});
