import { geocodeAddress, geocodeCity } from './nominatim';

const USER_AGENT =
  'Guia Comercial Admin/1.0 (contato@guiacomercial.com.br)';

describe('nominatim', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  it('geocodeAddress returns coordinates on success', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(
        JSON.stringify([{ lat: '-22.3145', lon: '-49.0602' }]),
        { status: 200 },
      ),
    );

    const point = await geocodeAddress('Rua Exemplo, 100, Bauru, SP');

    expect(point).toEqual({ lat: -22.3145, lng: -49.0602 });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining(
        'https://nominatim.openstreetmap.org/search?format=json',
      ),
      expect.objectContaining({
        headers: { 'User-Agent': USER_AGENT },
        signal: expect.any(AbortSignal),
      }),
    );
    const url = new URL(vi.mocked(globalThis.fetch).mock.calls[0]?.[0] as string);
    expect(url.searchParams.get('q')).toBe('Rua Exemplo, 100, Bauru, SP, Brasil');
    expect(url.searchParams.get('countrycodes')).toBe('br');
  });

  it('geocodeAddress returns null when no results', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(JSON.stringify([]), { status: 200 }),
    );

    await expect(geocodeAddress('Endereço Inexistente')).resolves.toBeNull();
  });

  it('geocodeCity queries city and state with Brazil suffix', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(
        JSON.stringify([{ lat: '-22.3145', lon: '-49.0602' }]),
        { status: 200 },
      ),
    );

    const point = await geocodeCity('Bauru', 'SP');

    expect(point).toEqual({ lat: -22.3145, lng: -49.0602 });
    const url = new URL(vi.mocked(globalThis.fetch).mock.calls[0]?.[0] as string);
    expect(url.searchParams.get('q')).toBe('Bauru, SP, Brazil');
  });

  it('geocodeAddress sends required User-Agent header', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(
        JSON.stringify([{ lat: '-15.7801', lon: '-47.9292' }]),
        { status: 200 },
      ),
    );

    await geocodeAddress('Brasília, DF');

    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: { 'User-Agent': USER_AGENT },
      }),
    );
  });
});
