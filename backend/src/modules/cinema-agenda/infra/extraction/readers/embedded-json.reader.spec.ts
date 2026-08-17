import { loadHtmlDocument } from '~/modules/cinema-agenda/infra/extraction/html-document.util';
import { EmbeddedJsonReader } from '~/modules/cinema-agenda/infra/extraction/readers/embedded-json.reader';

describe('EmbeddedJsonReader', () => {
  const reader = new EmbeddedJsonReader();

  it('reads session candidates from __NEXT_DATA__', () => {
    const html = `<!DOCTYPE html><html><body>
      <script id="__NEXT_DATA__" type="application/json">
        {
          "props": {
            "pageProps": {
              "sessions": [
                {
                  "title": "Filme Next",
                  "date": "2026-08-13",
                  "startTime": "20:15",
                  "room": "Sala 2"
                }
              ]
            }
          }
        }
      </script>
    </body></html>`;

    const result = reader.read(loadHtmlDocument(html));

    expect(result?.films).toEqual([
      expect.objectContaining({
        title: 'Filme Next',
        sessions: [
          expect.objectContaining({
            date: '2026-08-13',
            startTime: '20:15',
            room: 'Sala 2',
          }),
        ],
      }),
    ]);
  });

  it('ignores malformed embedded JSON blocks', () => {
    const html = `<script id="__NEXT_DATA__" type="application/json">{ broken }</script>`;

    expect(reader.read(loadHtmlDocument(html))).toBeNull();
  });
});
