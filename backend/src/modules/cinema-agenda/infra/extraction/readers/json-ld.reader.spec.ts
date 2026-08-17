import { loadHtmlDocument } from '~/modules/cinema-agenda/infra/extraction/html-document.util';
import { JsonLdReader } from '~/modules/cinema-agenda/infra/extraction/readers/json-ld.reader';

describe('JsonLdReader', () => {
  const reader = new JsonLdReader();

  it('reads ScreeningEvent nodes from JSON-LD blocks', () => {
    const html = `<!DOCTYPE html><html><body>
      <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "ScreeningEvent",
              "startDate": "2026-08-12T19:30:00-03:00",
              "workPresented": { "@type": "Movie", "name": "Filme JSON-LD" },
              "offers": { "price": "24.00", "priceCurrency": "BRL", "url": "https://ingressos.example/filme" }
            }
          ]
        }
      </script>
    </body></html>`;

    const result = reader.read(loadHtmlDocument(html));

    expect(result?.films).toEqual([
      expect.objectContaining({
        title: 'Filme JSON-LD',
        ticketUrl: 'https://ingressos.example/filme',
        sessions: [
          expect.objectContaining({
            date: '2026-08-12',
            startTime: '19:30',
            priceFullCents: 2400,
          }),
        ],
      }),
    ]);
  });

  it('ignores malformed JSON-LD blocks without throwing', () => {
    const html = `<script type="application/ld+json">{ invalid json }</script>`;

    expect(reader.read(loadHtmlDocument(html))).toBeNull();
  });

  it('returns null when JSON-LD is present but irrelevant', () => {
    const html = `<script type="application/ld+json">{"@type":"Organization","name":"Cine"}</script>`;

    expect(reader.read(loadHtmlDocument(html))).toBeNull();
  });
});
