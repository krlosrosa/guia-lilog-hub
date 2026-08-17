import { lookup as dnsLookup } from 'node:dns/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import {
  CINEMA_FETCH_BODY_TOO_LARGE_REASON,
  CINEMA_FETCH_CONTENT_TYPE_REJECTED_REASON,
  CINEMA_FETCH_URL_BLOCKED_REASON,
  CINEMA_FETCH_URL_INVALID_REASON,
  CINEMA_FETCH_URL_UNREACHABLE_REASON,
} from '~/modules/cinema-agenda/domain/cinema-fetch-reason-codes';
import { isPublicUnicastIp } from '~/modules/cinema-agenda/domain/ip-range.util';
import {
  CINEMA_FETCH_MAX_HTML_BYTES,
  CINEMA_FETCH_MAX_TEXT_BYTES,
  buildCinemaFetchHeaders,
  hasAmbiguousIpv4Literal,
  isAcceptableFetchStatus,
  parseAllowedContentType,
  UndiciSafeHtmlFetcherAdapter,
} from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(),
}));

const mockedDnsLookup = vi.mocked(dnsLookup);

describe('UndiciSafeHtmlFetcherAdapter helpers', () => {
  it('parses content-type media type without parameters', () => {
    expect(parseAllowedContentType('text/html; charset=utf-8')).toBe('text/html');
    expect(parseAllowedContentType('IMAGE/PNG')).toBe('image/png');
    expect(parseAllowedContentType(null)).toBeNull();
  });

  it('detects ambiguous IPv4 literals with leading zeros', () => {
    expect(hasAmbiguousIpv4Literal('0177.0.0.1')).toBe(true);
    expect(hasAmbiguousIpv4Literal('127.0.0.1')).toBe(false);
    expect(hasAmbiguousIpv4Literal('example.com')).toBe(false);
  });

  it('accepts SPA-style 404 HTML for documents only', () => {
    expect(isAcceptableFetchStatus(404, 'document', 'text/html')).toBe(true);
    expect(isAcceptableFetchStatus(404, 'image', 'text/html')).toBe(false);
    expect(isAcceptableFetchStatus(404, 'document', 'application/json')).toBe(
      false,
    );
    expect(isAcceptableFetchStatus(200, 'document', 'text/html')).toBe(true);
  });

  it('builds browser-like request headers for cinema pages', () => {
    expect(buildCinemaFetchHeaders()).toMatchObject({
      accept: expect.stringContaining('text/html'),
      'accept-language': 'pt-BR,pt;q=0.9',
      'user-agent': expect.stringContaining('GuiaComercial'),
    });
  });
});

describe('UndiciSafeHtmlFetcherAdapter', () => {
  let adapter: UndiciSafeHtmlFetcherAdapter;
  let localServerAdapter: UndiciSafeHtmlFetcherAdapter;
  let server: Server;
  let baseUrl: string;

  beforeEach(() => {
    adapter = new UndiciSafeHtmlFetcherAdapter({ timeoutMs: 5_000 });
    localServerAdapter = new UndiciSafeHtmlFetcherAdapter({
      timeoutMs: 5_000,
      validateIp: (address) =>
        address === '127.0.0.1' || isPublicUnicastIp(address),
    });
    mockedDnsLookup.mockReset();
  });

  afterEach(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  async function startServer(
    handler: (
      req: import('node:http').IncomingMessage,
      res: import('node:http').ServerResponse,
    ) => void,
  ): Promise<string> {
    server = createServer(handler);

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });

    const address = server.address() as AddressInfo;
    return `http://127.0.0.1:${address.port}`;
  }

  it('rejects unsupported protocols and embedded credentials', async () => {
    await expect(adapter.fetchDocument('ftp://example.com/page')).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_URL_INVALID_REASON,
    });

    await expect(
      adapter.fetchDocument('http://user:pass@example.com/page'),
    ).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_URL_INVALID_REASON,
    });
  });

  it.each([
    'http://127.0.0.1/',
    'http://10.0.0.1/',
    'http://192.168.1.1/',
    'http://169.254.169.254/',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://0177.0.0.1/',
  ])('blocks direct SSRF targets %s', async (url) => {
    await expect(adapter.fetchDocument(url)).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_URL_BLOCKED_REASON,
    });
  });

  it('blocks hostnames when DNS returns only non-public addresses', async () => {
    mockedDnsLookup.mockResolvedValue([
      { address: '127.0.0.1', family: 4 },
      { address: '10.0.0.1', family: 4 },
    ] as Awaited<ReturnType<typeof dnsLookup>>);

    await expect(
      adapter.fetchDocument('http://internal-only.example/page'),
    ).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_URL_BLOCKED_REASON,
    });
  });

  it('blocks hostnames that resolve only to loopback', async () => {
    mockedDnsLookup.mockResolvedValue([
      { address: '127.0.0.1', family: 4 },
    ] as Awaited<ReturnType<typeof dnsLookup>>);

    await expect(
      adapter.fetchDocument('http://loopback-host.example/page'),
    ).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_URL_BLOCKED_REASON,
    });
  });

  it('fetches legitimate HTML from a local server', async () => {
    baseUrl = await startServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<html><body>Cinema agenda</body></html>');
    });

    const result = await localServerAdapter.fetchDocument(`${baseUrl}/programacao`);

    expect(result).toEqual({
      ok: true,
      html: '<html><body>Cinema agenda</body></html>',
      finalUrl: `${baseUrl}/programacao`,
    });
  });

  it('follows redirects manually up to three hops', async () => {
    baseUrl = await startServer((req, res) => {
      if (req.url === '/start') {
        res.writeHead(302, { Location: `${baseUrl}/hop-1` });
        res.end();
        return;
      }

      if (req.url === '/hop-1') {
        res.writeHead(302, { Location: `${baseUrl}/final` });
        res.end();
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<html>final</html>');
    });

    const result = await localServerAdapter.fetchDocument(`${baseUrl}/start`);

    expect(result).toEqual({
      ok: true,
      html: '<html>final</html>',
      finalUrl: `${baseUrl}/final`,
    });
  });

  it('blocks redirects to metadata endpoints', async () => {
    baseUrl = await startServer((req, res) => {
      if (req.url === '/redirect') {
        res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' });
        res.end();
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<html>should-not-reach</html>');
    });

    await expect(localServerAdapter.fetchDocument(`${baseUrl}/redirect`)).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_URL_BLOCKED_REASON,
    });
  });

  it('rejects responses above the streaming byte limit', async () => {
    baseUrl = await startServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.write('a'.repeat(CINEMA_FETCH_MAX_HTML_BYTES));
      res.end('overflow');
    });

    await expect(localServerAdapter.fetchDocument(`${baseUrl}/large`)).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_BODY_TOO_LARGE_REASON,
    });
  });

  it('rejects unsupported content types for HTML documents', async () => {
    baseUrl = await startServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });

    await expect(localServerAdapter.fetchDocument(`${baseUrl}/json`)).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_CONTENT_TYPE_REJECTED_REASON,
    });
  });

  it('fetches JSON bodies via fetchText and fetchJson', async () => {
    baseUrl = await startServer((req, res) => {
      expect(req.headers['user-agent']).toContain('CustomAgent');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end('{"movies":1}');
    });

    const textResult = await localServerAdapter.fetchText(`${baseUrl}/showtimes`, {
      userAgent: 'CustomAgent/1.0',
    });

    expect(textResult).toEqual({
      ok: true,
      text: '{"movies":1}',
      finalUrl: `${baseUrl}/showtimes`,
      contentType: 'application/json',
    });

    const jsonResult = await localServerAdapter.fetchJson(`${baseUrl}/showtimes`, {
      userAgent: 'CustomAgent/1.0',
    });

    expect(jsonResult).toEqual({
      ok: true,
      data: { movies: 1 },
      finalUrl: `${baseUrl}/showtimes`,
    });
  });

  it('rejects JSON fetch when body exceeds text limit', async () => {
    baseUrl = await startServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.write('a'.repeat(CINEMA_FETCH_MAX_TEXT_BYTES));
      res.end('overflow');
    });

    await expect(localServerAdapter.fetchText(`${baseUrl}/large`)).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_BODY_TOO_LARGE_REASON,
    });
  });

  it('accepts 404 HTML responses from SPA cinema sites', async () => {
    mockedDnsLookup.mockResolvedValue([{ address: '127.0.0.1', family: 4 }]);

    baseUrl = await startServer((req, res) => {
      expect(req.headers['user-agent']).toContain('GuiaComercial');
      expect(req.headers.accept).toContain('text/html');
      res.writeHead(404, { 'Content-Type': 'text/html; charset=UTF-8' });
      res.end('<html><body><h1>Programação</h1></body></html>');
    });

    await expect(
      localServerAdapter.fetchDocument(`${baseUrl}/programacao`),
    ).resolves.toEqual({
      ok: true,
      html: '<html><body><h1>Programação</h1></body></html>',
      finalUrl: `${baseUrl}/programacao`,
    });
  });

  it('fetches allowed image types as binary buffers', async () => {
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    baseUrl = await startServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      res.end(pngBytes);
    });

    const result = await localServerAdapter.fetchImage(`${baseUrl}/poster.png`);

    expect(result).toEqual({
      ok: true,
      data: pngBytes,
      contentType: 'image/png',
    });
  });

  it('returns URL_UNREACHABLE when DNS lookup fails', async () => {
    mockedDnsLookup.mockRejectedValue(new Error('ENOTFOUND'));

    await expect(
      adapter.fetchDocument('http://missing-host.example/page'),
    ).resolves.toEqual({
      ok: false,
      reason: CINEMA_FETCH_URL_UNREACHABLE_REASON,
    });
  });
});
