import {
  CinearaujoSiteAdapter,
  parseProgrammingPanelDate,
} from '~/modules/cinema-agenda/infra/extraction/site-adapters/cinearaujo-site.adapter';

describe('CinearaujoSiteAdapter', () => {
  const adapter = new CinearaujoSiteAdapter();
  const sourceUrl =
    'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao';

  it('matches cinearaujo hostnames', () => {
    expect(adapter.matches('www.cinearaujo.com.br')).toBe(true);
    expect(adapter.matches('cinearaujo.com.br')).toBe(true);
    expect(adapter.matches('unknown.example')).toBe(false);
  });

  it('detects programming markers in cinema HTML', () => {
    const html =
      '<main><div class="box-prog-hor"><div class="horarios-container"><a class="ticket-horario">comprar 19:00</a></div></div></main>';

    expect(adapter.hasProgrammingSignals(html)).toBe(true);
  });

  it('parses panel date from aria-labelledby', () => {
    const panel =
      '<div id="programacao-dia-0" aria-labelledby="btn-dia-20260821">Filme</div>';

    expect(parseProgrammingPanelDate(panel)).toBe('2026-08-21');
  });

  it('extracts films and sessions from day panels inside the target week', async () => {
    const html = `<!DOCTYPE html><html><body><main id="conteudo-principal">
      <div id="programacao-dia-0" class="content-programacao abaProgDay" aria-labelledby="btn-dia-20260812">
        <div class="filme d-flex"><h3>Filme A</h3><div class="horarios-container">18:00</div></div>
      </div>
      <div id="programacao-dia-1" class="content-programacao abaProgDay" aria-labelledby="btn-dia-20260814">
        <div class="filme d-flex"><h3>Filme B</h3><div class="horarios-container">20:00</div></div>
      </div>
    </main></body></html>`;

    const result = await adapter.extract({
      html,
      sourceUrl,
      weekStart: '2026-08-10',
      cinemaId: 'cinema-1',
      forceLlm: false,
    });

    expect(result.films).toEqual([
      expect.objectContaining({
        title: 'Filme A',
        sessions: [
          expect.objectContaining({ date: '2026-08-12', startTime: '18:00' }),
        ],
      }),
      expect.objectContaining({
        title: 'Filme B',
        sessions: [
          expect.objectContaining({ date: '2026-08-14', startTime: '20:00' }),
        ],
      }),
    ]);
  });

  it('skips day panels outside the target week', async () => {
    const html = `<!DOCTYPE html><html><body><main id="conteudo-principal">
      <div id="programacao-dia-0" class="content-programacao abaProgDay" aria-labelledby="btn-dia-20260809">
        <div class="filme d-flex"><h3>Fora da semana</h3><div class="horarios-container">18:00</div></div>
      </div>
      <div id="programacao-dia-1" class="content-programacao abaProgDay" aria-labelledby="btn-dia-20260816">
        <div class="filme d-flex"><h3>Dia 16</h3><div class="horarios-container">18:00</div></div>
      </div>
    </main></body></html>`;

    const result = await adapter.extract({
      html,
      sourceUrl,
      weekStart: '2026-08-10',
      cinemaId: 'cinema-1',
      forceLlm: false,
    });

    expect(result.films).toHaveLength(1);
    expect(result.films[0]?.title).toBe('Dia 16');
  });
});
