import 'server-only';

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

import { env } from '~/env';

export const OAUTH_STATE_MAX_AGE_SECONDS = 10 * 60;

const TOKEN_SEPARATOR = '.';
const TOKEN_ENCODING = 'base64url' as const;
const PAYLOAD_ENCODING = 'utf8' as const;
const HMAC_ALGORITHM = 'sha256';

export type OAuthStatePayload = {
  nonce: string;
  cityId: string;
  returnOrigin: string;
  iat: number;
};

export type OAuthStateDecodeResult =
  | { ok: true; payload: OAuthStatePayload }
  | { ok: false; reason: 'MALFORMED' | 'BAD_SIGNATURE' | 'EXPIRED' };

const MALFORMED_RESULT: OAuthStateDecodeResult = {
  ok: false,
  reason: 'MALFORMED',
};

const BAD_SIGNATURE_RESULT: OAuthStateDecodeResult = {
  ok: false,
  reason: 'BAD_SIGNATURE',
};

const EXPIRED_RESULT: OAuthStateDecodeResult = {
  ok: false,
  reason: 'EXPIRED',
};

function signPayload(payloadJson: string): Buffer {
  return createHmac(HMAC_ALGORITHM, env.OAUTH_STATE_SECRET)
    .update(payloadJson, PAYLOAD_ENCODING)
    .digest();
}

function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

export function createOAuthNonce(): string {
  return randomUUID();
}

export function encodeOAuthState(
  input: Omit<OAuthStatePayload, 'iat'>,
): string {
  const payload: OAuthStatePayload = { ...input, iat: nowInSeconds() };
  const payloadJson = JSON.stringify(payload);
  const encodedPayload = Buffer.from(payloadJson, PAYLOAD_ENCODING).toString(
    TOKEN_ENCODING,
  );
  const encodedSignature = signPayload(payloadJson).toString(TOKEN_ENCODING);

  return `${encodedPayload}${TOKEN_SEPARATOR}${encodedSignature}`;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function parsePayload(payloadJson: string): OAuthStatePayload | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payloadJson);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return null;
  }

  const { nonce, cityId, returnOrigin, iat } = parsed as Record<
    keyof OAuthStatePayload,
    unknown
  >;

  if (
    !isNonEmptyString(nonce) ||
    !isNonEmptyString(cityId) ||
    !isNonEmptyString(returnOrigin) ||
    typeof iat !== 'number' ||
    !Number.isFinite(iat)
  ) {
    return null;
  }

  return { nonce, cityId, returnOrigin, iat };
}

function hasValidSignature(
  payloadJson: string,
  encodedSignature: string,
): boolean {
  const expected = signPayload(payloadJson);
  const received = Buffer.from(encodedSignature, TOKEN_ENCODING);

  // timingSafeEqual throws on length mismatch, which a forged signature can trigger.
  if (expected.length !== received.length) {
    return false;
  }

  return timingSafeEqual(expected, received);
}

export function decodeOAuthState(token: string): OAuthStateDecodeResult {
  const parts = token.split(TOKEN_SEPARATOR);
  if (parts.length !== 2) {
    return MALFORMED_RESULT;
  }

  const [encodedPayload, encodedSignature] = parts;
  if (!encodedPayload || !encodedSignature) {
    return MALFORMED_RESULT;
  }

  const payloadJson = Buffer.from(encodedPayload, TOKEN_ENCODING).toString(
    PAYLOAD_ENCODING,
  );
  const payload = parsePayload(payloadJson);
  if (!payload) {
    return MALFORMED_RESULT;
  }

  if (!hasValidSignature(payloadJson, encodedSignature)) {
    return BAD_SIGNATURE_RESULT;
  }

  if (nowInSeconds() - payload.iat > OAUTH_STATE_MAX_AGE_SECONDS) {
    return EXPIRED_RESULT;
  }

  return { ok: true, payload };
}
