import type { CinemaFetchFailureReason } from '~/modules/cinema-agenda/domain/cinema-fetch-reason-codes';

export type FetchDocumentResult =
  | { ok: true; html: string; finalUrl: string }
  | { ok: false; reason: CinemaFetchFailureReason };

export type FetchImageResult =
  | { ok: true; data: Buffer; contentType: string }
  | { ok: false; reason: CinemaFetchFailureReason };

export type FetchTextResult =
  | { ok: true; text: string; finalUrl: string; contentType: string }
  | { ok: false; reason: CinemaFetchFailureReason };

export type FetchJsonResult =
  | { ok: true; data: unknown; finalUrl: string }
  | { ok: false; reason: CinemaFetchFailureReason };

export type CinemaFetchRequestOptions = {
  userAgent?: string;
};

export abstract class SafeHtmlFetcherPort {
  abstract fetchDocument(url: string): Promise<FetchDocumentResult>;

  abstract fetchImage(url: string): Promise<FetchImageResult>;

  abstract fetchText(
    url: string,
    options?: CinemaFetchRequestOptions,
  ): Promise<FetchTextResult>;

  abstract fetchJson(
    url: string,
    options?: CinemaFetchRequestOptions,
  ): Promise<FetchJsonResult>;
}
