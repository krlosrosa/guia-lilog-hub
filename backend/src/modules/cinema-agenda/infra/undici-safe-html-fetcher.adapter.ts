import { lookup as dnsLookup } from 'node:dns/promises';

import { Injectable, Logger } from '@nestjs/common';
import { Agent, fetch as undiciFetch } from 'undici';

import {
  CINEMA_FETCH_BODY_TOO_LARGE_REASON,
  CINEMA_FETCH_CONTENT_TYPE_REJECTED_REASON,
  CINEMA_FETCH_TIMEOUT_REASON,
  CINEMA_FETCH_URL_BLOCKED_REASON,
  CINEMA_FETCH_URL_INVALID_REASON,
  CINEMA_FETCH_URL_UNREACHABLE_REASON,
  type CinemaFetchFailureReason,
} from '~/modules/cinema-agenda/domain/cinema-fetch-reason-codes';
import { isPublicUnicastIp } from '~/modules/cinema-agenda/domain/ip-range.util';
import {
  SafeHtmlFetcherPort,
  type FetchDocumentResult,
  type FetchImageResult,
  type FetchJsonResult,
  type FetchTextResult,
  type CinemaFetchRequestOptions,
} from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';

export const CINEMA_FETCH_MAX_HTML_BYTES = 2 * 1024 * 1024;
export const CINEMA_FETCH_MAX_TEXT_BYTES = 2 * 1024 * 1024;
export const CINEMA_FETCH_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const CINEMA_FETCH_MAX_REDIRECTS = 3;
export const CINEMA_FETCH_DEFAULT_TIMEOUT_MS = 15_000;

export const CINEMA_FETCH_ALLOWED_HTML_CONTENT_TYPES = [
  'text/html',
  'application/xhtml+xml',
] as const;

export const CINEMA_FETCH_ALLOWED_TEXT_CONTENT_TYPES = [
  'application/json',
  'text/json',
  'text/plain',
  'application/javascript',
] as const;

export const CINEMA_FETCH_ALLOWED_IMAGE_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

type FetchFailure = { ok: false; reason: CinemaFetchFailureReason };

type ResolvedTarget = {
  url: URL;
  pinnedAddress: string;
  pinnedFamily: 4 | 6;
};

type FetchKind = 'document' | 'image' | 'text';

const DEFAULT_CINEMA_FETCH_USER_AGENT =
  'Mozilla/5.0 (compatible; GuiaComercial/1.0; +https://guia-comercial.local)';

const IPV4_DECIMAL_PATTERN = /^\d+\.\d+\.\d+\.\d+$/;

export function parseAllowedContentType(
  header: string | null,
): string | null {
  if (!header) {
    return null;
  }

  const mediaType = header.split(';')[0]?.trim().toLowerCase();
  return mediaType || null;
}

export function hasAmbiguousIpv4Literal(hostname: string): boolean {
  if (!IPV4_DECIMAL_PATTERN.test(hostname)) {
    return false;
  }

  return hostname.split('.').some((octet) => octet.length > 1 && octet.startsWith('0'));
}

function failure(reason: CinemaFetchFailureReason): FetchFailure {
  return { ok: false, reason };
}

function isAllowedContentType(
  contentType: string,
  allowed: readonly string[],
): boolean {
  return allowed.includes(contentType);
}

export function buildCinemaFetchHeaders(
  userAgent: string = DEFAULT_CINEMA_FETCH_USER_AGENT,
): Record<string, string> {
  return {
    accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
    'accept-language': 'pt-BR,pt;q=0.9',
    'user-agent': userAgent,
  };
}

export function buildCinemaJsonFetchHeaders(
  userAgent: string = DEFAULT_CINEMA_FETCH_USER_AGENT,
): Record<string, string> {
  return {
    accept: 'application/json,text/plain;q=0.9,*/*;q=0.8',
    'accept-language': 'pt-BR,pt;q=0.9',
    'user-agent': userAgent,
  };
}

export function isAcceptableFetchStatus(
  status: number,
  kind: FetchKind,
  contentType: string | null,
): boolean {
  if (status >= 200 && status < 300) {
    return true;
  }

  // Some cinema sites (e.g. Cine Araújo / CodeIgniter SPAs) respond 404 with
  // text/html for client-side routes such as /programacao.
  if (
    kind === 'document' &&
    status === 404 &&
    contentType &&
    isAllowedContentType(contentType, CINEMA_FETCH_ALLOWED_HTML_CONTENT_TYPES)
  ) {
    return true;
  }

  return false;
}

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.name === 'AbortError' ||
    error.name === 'TimeoutError' ||
    error.message.toLowerCase().includes('timeout')
  );
}

async function readBodyWithLimit(
  body: { getReader(): ReadableStreamDefaultReader<Uint8Array> } | null,
  maxBytes: number,
): Promise<{ ok: true; data: Buffer } | FetchFailure> {
  if (!body) {
    return { ok: true, data: Buffer.alloc(0) };
  }

  const reader = body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      totalBytes += value.byteLength;

      if (totalBytes > maxBytes) {
        await reader.cancel();
        return failure(CINEMA_FETCH_BODY_TOO_LARGE_REASON);
      }

      chunks.push(Buffer.from(value));
    }
  } catch {
    return failure(CINEMA_FETCH_URL_UNREACHABLE_REASON);
  }

  return { ok: true, data: Buffer.concat(chunks) };
}

function createPinnedAgent(target: ResolvedTarget): Agent {
  return new Agent({
    connect: {
      lookup: (_hostname, options, callback) => {
        const entry = {
          address: target.pinnedAddress,
          family: target.pinnedFamily,
        };

        if (options?.all) {
          callback(null, [entry]);
          return;
        }

        callback(null, entry.address, entry.family);
      },
    },
  });
}

async function resolveTarget(
  urlString: string,
  validateIp: (address: string) => boolean,
): Promise<
  | { ok: true; target: ResolvedTarget }
  | FetchFailure
> {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(urlString);
  } catch {
    return failure(CINEMA_FETCH_URL_INVALID_REASON);
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return failure(CINEMA_FETCH_URL_INVALID_REASON);
  }

  if (parsedUrl.username || parsedUrl.password) {
    return failure(CINEMA_FETCH_URL_INVALID_REASON);
  }

  const hostname = parsedUrl.hostname;

  if (!hostname) {
    return failure(CINEMA_FETCH_URL_INVALID_REASON);
  }

  if (hasAmbiguousIpv4Literal(hostname)) {
    return failure(CINEMA_FETCH_URL_BLOCKED_REASON);
  }

  if (hostname.includes(':') || hostname.includes('.')) {
    if (validateIp(hostname)) {
      const pinnedFamily = hostname.includes(':') ? 6 : 4;
      return {
        ok: true,
        target: {
          url: parsedUrl,
          pinnedAddress: hostname,
          pinnedFamily,
        },
      };
    }

    if (IPV4_DECIMAL_PATTERN.test(hostname) || hostname.includes(':')) {
      return failure(CINEMA_FETCH_URL_BLOCKED_REASON);
    }
  }

  let addresses: Array<{ address: string; family: number }>;

  try {
    addresses = await dnsLookup(hostname, { all: true });
  } catch {
    return failure(CINEMA_FETCH_URL_UNREACHABLE_REASON);
  }

  if (addresses.length === 0) {
    return failure(CINEMA_FETCH_URL_UNREACHABLE_REASON);
  }

  const publicAddresses = addresses.filter(({ address }) =>
    validateIp(address),
  );

  if (publicAddresses.length === 0) {
    return failure(CINEMA_FETCH_URL_BLOCKED_REASON);
  }

  const primary = publicAddresses[0]!;

  return {
    ok: true,
    target: {
      url: parsedUrl,
      pinnedAddress: primary.address,
      pinnedFamily: primary.family === 6 ? 6 : 4,
    },
  };
}

@Injectable()
export class UndiciSafeHtmlFetcherAdapter extends SafeHtmlFetcherPort {
  private readonly logger = new Logger(UndiciSafeHtmlFetcherAdapter.name);
  private readonly validateIp: (address: string) => boolean;

  constructor(
    private readonly options: {
      timeoutMs?: number;
      validateIp?: (address: string) => boolean;
    } = {},
  ) {
    super();
    this.validateIp = options.validateIp ?? isPublicUnicastIp;
  }

  private get timeoutMs(): number {
    return this.options.timeoutMs ?? CINEMA_FETCH_DEFAULT_TIMEOUT_MS;
  }

  async fetchDocument(url: string): Promise<FetchDocumentResult> {
    return this.fetchResource(url, 'document') as Promise<FetchDocumentResult>;
  }

  async fetchImage(url: string): Promise<FetchImageResult> {
    return this.fetchResource(url, 'image') as Promise<FetchImageResult>;
  }

  async fetchText(
    url: string,
    options?: CinemaFetchRequestOptions,
  ): Promise<FetchTextResult> {
    return this.fetchResource(
      url,
      'text',
      options,
    ) as Promise<FetchTextResult>;
  }

  async fetchJson(
    url: string,
    options?: CinemaFetchRequestOptions,
  ): Promise<FetchJsonResult> {
    const textResult = await this.fetchText(url, options);
    if (!textResult.ok) {
      return textResult;
    }

    try {
      return {
        ok: true,
        data: JSON.parse(textResult.text),
        finalUrl: textResult.finalUrl,
      };
    } catch {
      return failure(CINEMA_FETCH_CONTENT_TYPE_REJECTED_REASON);
    }
  }

  private async fetchResource(
    url: string,
    kind: FetchKind,
    options?: CinemaFetchRequestOptions,
  ): Promise<FetchDocumentResult | FetchImageResult | FetchTextResult> {
    try {
      return await this.fetchResourceInternal(url, kind, options);
    } catch (error) {
      if (isTimeoutError(error)) {
        return failure(CINEMA_FETCH_TIMEOUT_REASON);
      }

      return failure(CINEMA_FETCH_URL_UNREACHABLE_REASON);
    }
  }

  private async fetchResourceInternal(
    initialUrl: string,
    kind: FetchKind,
    options?: CinemaFetchRequestOptions,
  ): Promise<FetchDocumentResult | FetchImageResult | FetchTextResult> {
    const maxBytes =
      kind === 'image'
        ? CINEMA_FETCH_MAX_IMAGE_BYTES
        : kind === 'text'
          ? CINEMA_FETCH_MAX_TEXT_BYTES
          : CINEMA_FETCH_MAX_HTML_BYTES;
    const allowedContentTypes =
      kind === 'document'
        ? CINEMA_FETCH_ALLOWED_HTML_CONTENT_TYPES
        : kind === 'image'
          ? CINEMA_FETCH_ALLOWED_IMAGE_CONTENT_TYPES
          : CINEMA_FETCH_ALLOWED_TEXT_CONTENT_TYPES;

    let currentUrl = initialUrl;
    let redirectCount = 0;

    while (true) {
      const resolved = await resolveTarget(currentUrl, this.validateIp);

      if (!resolved.ok) {
        this.logger.warn(
          `Fetch resolve failed for ${currentUrl}: ${resolved.reason}`,
        );
        return resolved;
      }

      const { target } = resolved;
      const agent = createPinnedAgent(target);
      const signal = AbortSignal.timeout(this.timeoutMs);

      let response: Awaited<ReturnType<typeof undiciFetch>>;

      try {
        response = await undiciFetch(target.url, {
          redirect: 'manual',
          dispatcher: agent,
          signal,
          headers:
            kind === 'text'
              ? buildCinemaJsonFetchHeaders(options?.userAgent)
              : buildCinemaFetchHeaders(options?.userAgent),
        });
      } catch (error) {
        await agent.close();

        if (isTimeoutError(error)) {
          this.logger.warn(`Fetch timeout for ${currentUrl}`);
          return failure(CINEMA_FETCH_TIMEOUT_REASON);
        }

        this.logger.warn(
          `Fetch network error for ${currentUrl}: ${error instanceof Error ? error.message : 'unknown'}`,
        );
        return failure(CINEMA_FETCH_URL_UNREACHABLE_REASON);
      }

      if (response.status >= 300 && response.status < 400) {
        await agent.close();

        const locationHeader = response.headers.get('location');

        if (!locationHeader) {
          return failure(CINEMA_FETCH_URL_UNREACHABLE_REASON);
        }

        redirectCount += 1;

        if (redirectCount > CINEMA_FETCH_MAX_REDIRECTS) {
          return failure(CINEMA_FETCH_URL_UNREACHABLE_REASON);
        }

        currentUrl = new URL(locationHeader, target.url).href;
        continue;
      }

      const contentType = parseAllowedContentType(
        response.headers.get('content-type'),
      );

      if (!isAcceptableFetchStatus(response.status, kind, contentType)) {
        await agent.close();
        await response.body?.cancel();
        this.logger.warn(
          `Fetch rejected status for ${currentUrl}: status=${response.status} contentType=${contentType ?? 'none'}`,
        );
        return failure(CINEMA_FETCH_URL_UNREACHABLE_REASON);
      }

      if (
        !contentType ||
        !isAllowedContentType(contentType, allowedContentTypes)
      ) {
        await agent.close();
        await response.body?.cancel();
        this.logger.warn(
          `Fetch rejected content-type for ${currentUrl}: ${contentType ?? 'none'}`,
        );
        return failure(CINEMA_FETCH_CONTENT_TYPE_REJECTED_REASON);
      }

      const bodyResult = await readBodyWithLimit(response.body, maxBytes);
      await agent.close();

      if (!bodyResult.ok) {
        return bodyResult;
      }

      if (kind === 'document') {
        return {
          ok: true,
          html: bodyResult.data.toString('utf8'),
          finalUrl: target.url.href,
        } satisfies FetchDocumentResult;
      }

      if (kind === 'text') {
        return {
          ok: true,
          text: bodyResult.data.toString('utf8'),
          finalUrl: target.url.href,
          contentType: contentType ?? 'application/octet-stream',
        } satisfies FetchTextResult;
      }

      return {
        ok: true,
        data: bodyResult.data,
        contentType,
      } satisfies FetchImageResult;
    }
  }
}
