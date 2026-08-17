import {
  expandProgrammingFetchTargets,
  extractDayProgrammingFragment,
  isDayScopedProgrammingVendor,
  mergeProgrammingHtmlParts,
  stripTrailingIsoDate,
} from '~/modules/cinema-agenda/application/helpers/programming-fetch-targets';

describe('programming-fetch-targets', () => {
  const veloxBase =
    'https://www.veloxtickets.com/Parceiro/P-ALAMEDA/Local/Cinema/Bauru/Cinen-Fun-Alameda-Rodoserv-Center/ROD';

  it('detects Velox day-scoped programming URLs', () => {
    expect(isDayScopedProgrammingVendor(veloxBase)).toBe(true);
    expect(isDayScopedProgrammingVendor(`${veloxBase}/2026-08-16`)).toBe(true);
    expect(isDayScopedProgrammingVendor('https://www.cinearaujo.com.br/programacao')).toBe(
      false,
    );
  });

  it('expands Velox URLs to each day of the collection week', () => {
    expect(expandProgrammingFetchTargets(veloxBase, '2026-08-17')).toEqual([
      {
        url: `${veloxBase}/2026-08-17`,
        sessionDate: '2026-08-17',
      },
      {
        url: `${veloxBase}/2026-08-18`,
        sessionDate: '2026-08-18',
      },
      {
        url: `${veloxBase}/2026-08-19`,
        sessionDate: '2026-08-19',
      },
      {
        url: `${veloxBase}/2026-08-20`,
        sessionDate: '2026-08-20',
      },
      {
        url: `${veloxBase}/2026-08-21`,
        sessionDate: '2026-08-21',
      },
      {
        url: `${veloxBase}/2026-08-22`,
        sessionDate: '2026-08-22',
      },
      {
        url: `${veloxBase}/2026-08-23`,
        sessionDate: '2026-08-23',
      },
    ]);
  });

  it('normalizes Velox URLs that already include a trailing date', () => {
    expect(stripTrailingIsoDate(`${veloxBase}/2026-08-16`)).toBe(veloxBase);
    expect(expandProgrammingFetchTargets(`${veloxBase}/2026-08-16`, '2026-08-17')[0]).toEqual(
      {
        url: `${veloxBase}/2026-08-17`,
        sessionDate: '2026-08-17',
      },
    );
  });

  it('keeps generic URLs as a single fetch target', () => {
    const url = 'https://cinema.example.com/programacao';
    expect(expandProgrammingFetchTargets(url, '2026-08-17')).toEqual([
      { url, sessionDate: null },
    ]);
  });

  it('extracts compact film blocks from day-scoped vendor HTML', () => {
    const html = `
      <html><body>
        <nav>menu</nav>
        <div class="film">
          <h5>Homem-Aranha</h5>
          <a href="/Parceiro/P-ALAMEDA/Ingressos/Cinema/Bauru/Homem-Aranha/Center/2026-08-17/abc">19:35</a>
        </div>
        <footer>rodape</footer>
      </body></html>
    `;

    const fragment = extractDayProgrammingFragment(html);

    expect(fragment).toContain('Homem-Aranha');
    expect(fragment).toContain('Ingressos/Cinema');
    expect(fragment).not.toContain('menu');
    expect(fragment).not.toContain('rodape');
  });

  it('merges day sections with programming date markers for the LLM', () => {
    expect(
      mergeProgrammingHtmlParts([
        { sessionDate: '2026-08-17', html: '<a>20:15</a>' },
        { sessionDate: '2026-08-18', html: '<a>18:00</a>' },
      ]),
    ).toContain('data-cinema-programming-date="2026-08-17"');
    expect(
      mergeProgrammingHtmlParts([
        { sessionDate: '2026-08-17', html: '<a>20:15</a>' },
        { sessionDate: '2026-08-18', html: '<a>18:00</a>' },
      ]),
    ).toContain('data-cinema-programming-date="2026-08-18"');
  });
});
