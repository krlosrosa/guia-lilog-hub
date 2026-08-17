import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';

describe('CinemaHtmlPrunerService', () => {
  const service = new CinemaHtmlPrunerService();

  it('strips generic noise tags from the main content', () => {
    const html = `<!DOCTYPE html><html><body>
      <style>.noise{color:red}</style>
      <main>
        <h2>Filme X</h2>
        <nav>Menu</nav>
        <p>19:00</p>
        <script>window.app = {}</script>
        <footer>Rodapé</footer>
      </main>
    </body></html>`;

    const pruned = service.pruneForExtraction(html);

    expect(pruned).toContain('Filme X');
    expect(pruned).toContain('19:00');
    expect(pruned).not.toContain('<script');
    expect(pruned).not.toContain('<style');
    expect(pruned).not.toContain('<nav');
    expect(pruned).not.toContain('<footer');
  });

  it('never returns an empty string for non-empty html even with weekStart', () => {
    const html = `<!DOCTYPE html><html><body><main>
      <p>Programação genérica sem painéis de dia</p>
    </main></body></html>`;

    const pruned = service.pruneForExtraction(html, { weekStart: '2026-08-10' });

    expect(pruned.trim().length).toBeGreaterThan(0);
    expect(pruned).toContain('Programação genérica');
  });

  it('falls back to the full document when main is absent', () => {
    const html = '<html><body><p>Conteúdo fora do main</p></body></html>';

    const pruned = service.pruneForExtraction(html);

    expect(pruned).toContain('Conteúdo fora do main');
  });
});
