import { CinemaPosterCatalogService } from '~/modules/cinema-agenda/domain/cinema-poster-catalog.service';

describe('CinemaPosterCatalogService', () => {
  const service = new CinemaPosterCatalogService();
  const sourceUrl =
    'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao';

  it('maps film titles to poster URLs from img tags with alt text', () => {
    const html = `<div class="filme d-flex">
      <img src="https://cdn.example.com/poster-a.jpg" alt="Filme A" />
      <img src="/posters/b.jpg" alt="Filme B" />
    </div>`;

    const catalog = service.extractFromHtml(html, sourceUrl);

    expect(catalog.get('filme a')).toBe('https://cdn.example.com/poster-a.jpg');
    expect(catalog.get('filme b')).toBe(
      'https://www.cinearaujo.com.br/posters/b.jpg',
    );
  });

  it('ignores duplicate titles and keeps the first poster', () => {
    const html = `<img src="https://cdn.example.com/first.jpg" alt="Filme A" />
      <img src="https://cdn.example.com/second.jpg" alt="Filme A" />`;

    const catalog = service.extractFromHtml(html, sourceUrl);

    expect(catalog.get('filme a')).toBe('https://cdn.example.com/first.jpg');
    expect(catalog.size).toBe(1);
  });

  it('resolves poster URLs by normalized title', () => {
    const catalog = new Map([
      ['homem-aranha: um novo dia', 'https://cdn.example.com/spider.jpg'],
    ]);

    expect(
      service.resolvePosterUrlForTitle(catalog, 'Homem-Aranha: Um Novo Dia'),
    ).toBe('https://cdn.example.com/spider.jpg');
  });
});
