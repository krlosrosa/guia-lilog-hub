import { CinearaujoSiteAdapter } from '~/modules/cinema-agenda/infra/extraction/site-adapters/cinearaujo-site.adapter';
import {
  CINEMA_SITE_ADAPTERS,
  SiteAdapterRegistry,
} from '~/modules/cinema-agenda/infra/extraction/site-adapters/site-adapter.registry';

describe('SiteAdapterRegistry', () => {
  const cinearaujo = new CinearaujoSiteAdapter();
  const registry = new SiteAdapterRegistry([cinearaujo]);

  it('resolves adapters by hostname suffix', () => {
    expect(
      registry.resolve(
        'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao',
      ),
    ).toBe(cinearaujo);
  });

  it('returns null for unknown hosts', () => {
    expect(registry.resolve('https://unknown.example/programacao')).toBeNull();
  });

  it('delegates programming signal detection to the resolved adapter', () => {
    const html =
      '<main><div class="horarios-container"><a class="ticket-horario">comprar 19:00</a></div></main>';

    expect(
      registry.hasProgrammingSignals(
        'https://www.cinearaujo.com.br/programacao',
        html,
      ),
    ).toBe(true);
    expect(
      registry.hasProgrammingSignals('https://unknown.example/programacao', html),
    ).toBe(false);
  });

  it('exposes the site adapters token for module wiring', () => {
    expect(CINEMA_SITE_ADAPTERS).toBeDefined();
  });
});
