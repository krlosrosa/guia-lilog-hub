import {
  CITY_DEFAULT_COUNTRY,
  City,
} from '~/modules/cities/domain/city.entity';

describe('City', () => {
  it('creates a new city as active in Brasil', () => {
    const city = City.createNew({
      name: 'Florianópolis',
      stateCode: 'SC',
      slug: 'florianopolis-sc',
    });

    expect(city.country).toBe(CITY_DEFAULT_COUNTRY);
    expect(city.isActive).toBe(true);
    expect(city.name.toString()).toBe('Florianópolis');
    expect(city.stateCode.toString()).toBe('SC');
    expect(city.slug.toString()).toBe('florianopolis-sc');
    expect(city.hostname).toBeNull();
  });

  it('stores an optional hostname', () => {
    const city = City.createNew({
      name: 'São Paulo',
      stateCode: 'SP',
      slug: 'sao-paulo-sp',
      hostname: 'sp.guia.com.br',
    });

    expect(city.hostname?.toString()).toBe('sp.guia.com.br');
  });

  it('updates name, state code, slug and hostname through value objects', () => {
    const city = City.createNew({
      name: 'Old Name',
      stateCode: 'SP',
      slug: 'old-name-sp',
      hostname: 'old.example.com',
    });

    city.updateDetails({
      name: 'Campinas',
      stateCode: 'sp',
      slug: 'campinas-sp',
      hostname: '',
    });

    expect(city.name.toString()).toBe('Campinas');
    expect(city.stateCode.toString()).toBe('SP');
    expect(city.slug.toString()).toBe('campinas-sp');
    expect(city.hostname).toBeNull();
  });

  it('toggles isActive without soft delete', () => {
    const city = City.createNew({
      name: 'Joinville',
      stateCode: 'SC',
      slug: 'joinville-sc',
    });

    city.setActive(false);

    expect(city.isActive).toBe(false);
    expect(city.isDeleted).toBe(false);
    expect(city.deletedAt).toBeNull();
  });

  it('rejects a country other than Brasil when provided', () => {
    expect(
      () =>
        new City({
          name: 'Test',
          stateCode: 'SP',
          slug: 'test-sp',
          country: 'Argentina',
        }),
    ).toThrow('City country must be Brasil');
  });
});
