import {
  CINEMA_EXTRACTION_MAX_CHARS_DEFAULT,
  HtmlToMarkdownService,
} from '~/modules/cinema-agenda/domain/html-to-markdown.service';

describe('HtmlToMarkdownService', () => {
  const service = new HtmlToMarkdownService();

  it('removes noisy tags and preserves session tables and links', () => {
    const html = `
      <html>
        <head>
          <script>alert('xss')</script>
          <style>.hidden { display: none; }</style>
        </head>
        <body>
          <nav>Menu</nav>
          <main>
            <h1>Programação</h1>
            <table>
              <tr><td>Filme A</td><td>14:30</td><td><a href="https://cinema.example/tickets/a">Comprar</a></td></tr>
              <tr><td>Filme B</td><td>18:00</td><td><a href="https://cinema.example/tickets/b">Comprar</a></td></tr>
            </table>
          </main>
          <footer>Rodapé</footer>
          <noscript>Ative JS</noscript>
          <svg><circle /></svg>
          <iframe src="https://ads.example"></iframe>
          <form><input /></form>
        </body>
      </html>
    `;

    const markdown = service.convert(html);

    expect(markdown).toContain('Programação');
    expect(markdown).toContain('| Filme A | 14:30 |');
    expect(markdown).toContain('[Comprar](https://cinema.example/tickets/a)');
    expect(markdown).not.toMatch(/script|style|nav|footer|noscript|svg|iframe|form/i);
  });

  it('truncates the middle when markdown exceeds maxChars', () => {
    const html = `<main>${'x'.repeat(500)}<table><tr><td>Sessão</td></tr></table>${'y'.repeat(500)}</main>`;

    const markdown = service.convert(html, 120);

    expect(markdown.length).toBeLessThanOrEqual(120);
    expect(markdown).toContain('conteúdo omitido');
    expect(markdown.startsWith('x'.repeat(10))).toBe(true);
    expect(markdown.endsWith('y'.repeat(10))).toBe(true);
  });

  it('reduces token footprint by at least 80% on verbose HTML fixture', () => {
    const html = `
      <html>
        <head>${'<meta name="tag" content="noise">'.repeat(200)}</head>
        <body>
          ${'<div class="ad"><span>propaganda</span></div>'.repeat(150)}
          <table>
            <tr><th>Filme</th><th>Horário</th><th>Ingresso</th></tr>
            <tr><td>Duna 2</td><td>19:30</td><td><a href="https://cinema.example/duna">Comprar</a></td></tr>
          </table>
        </body>
      </html>
    `;

    const markdown = service.convert(html, CINEMA_EXTRACTION_MAX_CHARS_DEFAULT);
    const reductionRatio = 1 - markdown.length / html.length;

    expect(reductionRatio).toBeGreaterThanOrEqual(0.8);
    expect(markdown).toContain('Duna 2');
    expect(markdown).toContain('19:30');
  });
});
