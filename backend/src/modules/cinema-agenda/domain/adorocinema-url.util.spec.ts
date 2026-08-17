import {
  isAdorocinemaProgrammingUrl,
  parseAdorocinemaTheaterUrl,
} from '~/modules/cinema-agenda/domain/adorocinema-url.util';

describe('parseAdorocinemaTheaterUrl', () => {
  it('accepts canonical AdoroCinema theater URLs', () => {
    expect(
      parseAdorocinemaTheaterUrl(
        'https://www.adorocinema.com/programacao/cinema-F0889/',
      ),
    ).toEqual({
      ok: true,
      theaterCode: 'F0889',
      canonicalUrl: 'https://www.adorocinema.com/programacao/cinema-F0889/',
    });
  });

  it('accepts URLs without www and trailing slash', () => {
    expect(
      parseAdorocinemaTheaterUrl(
        'https://adorocinema.com/programacao/cinema-f0889',
      ),
    ).toEqual({
      ok: true,
      theaterCode: 'F0889',
      canonicalUrl: 'https://www.adorocinema.com/programacao/cinema-F0889/',
    });
  });

  it('ignores query string and hash fragments', () => {
    expect(
      parseAdorocinemaTheaterUrl(
        'https://www.adorocinema.com/programacao/cinema-F0889/?ref=home#shwt_date=2026-08-16',
      ),
    ).toEqual({
      ok: true,
      theaterCode: 'F0889',
      canonicalUrl: 'https://www.adorocinema.com/programacao/cinema-F0889/',
    });
  });

  it('rejects non-AdoroCinema hosts', () => {
    expect(
      parseAdorocinemaTheaterUrl(
        'https://www.cinearaujo.com.br/programacao/cinema-F0889/',
      ),
    ).toEqual({ ok: false, reason: 'NOT_ADOROCINEMA' });
  });

  it('rejects AdoroCinema URLs without theater code', () => {
    expect(
      parseAdorocinemaTheaterUrl('https://www.adorocinema.com/programacao/'),
    ).toEqual({ ok: false, reason: 'URL_INVALID' });
  });

  it('rejects malformed URLs', () => {
    expect(parseAdorocinemaTheaterUrl('not-a-url')).toEqual({
      ok: false,
      reason: 'URL_INVALID',
    });
  });

  it('exposes isAdorocinemaProgrammingUrl helper', () => {
    expect(
      isAdorocinemaProgrammingUrl(
        'https://www.adorocinema.com/programacao/cinema-F0889/',
      ),
    ).toBe(true);
    expect(isAdorocinemaProgrammingUrl('https://example.com/')).toBe(false);
  });
});
