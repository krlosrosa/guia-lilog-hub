import {
  isValidTicketUrl,
  normalizeHttpUrl,
} from '~/modules/cinema-agenda/domain/cinema-url.util';

describe('cinema-url.util', () => {
  it('normalizes relay ticket URLs with unencoded spaces', () => {
    const raw =
      'https://relay.mvtx.us/ticketing/dbz?code_theater=F0070&code=Premium;Nacional; Original';

    const normalized = normalizeHttpUrl(raw);

    expect(normalized).toBe(
      'https://relay.mvtx.us/ticketing/dbz?code_theater=F0070&code=Premium;Nacional;%20Original',
    );
    expect(isValidTicketUrl(raw)).toBe(true);
  });

  it('rejects non-http URLs', () => {
    expect(normalizeHttpUrl('ftp://example.com/tickets')).toBeNull();
  });
});
