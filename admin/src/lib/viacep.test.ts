import { fetchViaCep } from './viacep';

describe('viacep', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  it('fetchViaCep returns address and coordinates on success', async () => {
    vi.mocked(globalThis.fetch).mockImplementation(async (url) => {
      if (String(url).includes('viacep.com.br')) {
        return new Response(
          JSON.stringify({
            logradouro: 'Rua Exemplo',
            bairro: 'Centro',
            localidade: 'Bauru',
            uf: 'SP',
          }),
          { status: 200 },
        );
      }

      return new Response(
        JSON.stringify({
          location: {
            coordinates: {
              latitude: '-22.315486',
              longitude: '-49.063271',
            },
          },
        }),
        { status: 200 },
      );
    });

    const result = await fetchViaCep('17015-020');

    expect(result).toEqual({
      logradouro: 'Rua Exemplo',
      bairro: 'Centro',
      localidade: 'Bauru',
      uf: 'SP',
      lat: -22.315486,
      lng: -49.063271,
    });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://viacep.com.br/ws/17015020/json/',
      { signal: expect.any(AbortSignal) },
    );
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://brasilapi.com.br/api/cep/v2/17015020',
      { signal: expect.any(AbortSignal) },
    );
  });

  it('fetchViaCep returns address without coordinates when Brasil API fails', async () => {
    vi.mocked(globalThis.fetch).mockImplementation(async (url) => {
      if (String(url).includes('viacep.com.br')) {
        return new Response(
          JSON.stringify({
            logradouro: 'Rua Teste',
            bairro: 'Jardim',
            localidade: 'Bauru',
            uf: 'SP',
          }),
          { status: 200 },
        );
      }

      return new Response(null, { status: 404 });
    });

    const result = await fetchViaCep('17015020');

    expect(result).toEqual({
      logradouro: 'Rua Teste',
      bairro: 'Jardim',
      localidade: 'Bauru',
      uf: 'SP',
    });
  });

  it('fetchViaCep normalizes cep to 8 digits', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          logradouro: 'Rua Teste',
          bairro: 'Jardim',
          localidade: 'Bauru',
          uf: 'SP',
        }),
        { status: 200 },
      ),
    );

    await fetchViaCep('17015.020');

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://viacep.com.br/ws/17015020/json/',
      { signal: expect.any(AbortSignal) },
    );
  });

  it('fetchViaCep returns null when ViaCEP reports erro', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(JSON.stringify({ erro: true }), { status: 200 }),
    );

    await expect(fetchViaCep('00000000')).resolves.toBeNull();
  });

  it('fetchViaCep returns null on network error', async () => {
    vi.mocked(globalThis.fetch).mockRejectedValue(new Error('Network error'));

    await expect(fetchViaCep('17015020')).resolves.toBeNull();
  });

  it('fetchViaCep returns null on timeout', async () => {
    vi.useFakeTimers();

    vi.mocked(globalThis.fetch).mockImplementation((_url, init) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });

    const promise = fetchViaCep('17015020');
    await vi.advanceTimersByTimeAsync(3001);

    await expect(promise).resolves.toBeNull();

    vi.useRealTimers();
  });
});
