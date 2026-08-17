vi.mock('server-only', () => ({}));

import { createHmac } from 'node:crypto';

const { testSecret } = vi.hoisted(() => ({
  testSecret: 'vitest-oauth-state-secret-0123456789abc',
}));

vi.mock('~/env', () => ({
  env: {
    OAUTH_STATE_SECRET: testSecret,
    NODE_ENV: 'test',
  },
}));

import {
  createOAuthNonce,
  decodeOAuthState,
  encodeOAuthState,
  OAUTH_STATE_MAX_AGE_SECONDS,
  type OAuthStatePayload,
} from '~/features/establishment-owner/oauth-state';

const CITY_ID = '11111111-1111-4111-8111-111111111111';
const RETURN_ORIGIN = 'http://sao-paulo.localhost:3000';

function signToken(payloadJson: string): string {
  const encodedPayload = Buffer.from(payloadJson, 'utf8').toString('base64url');
  const signature = createHmac('sha256', testSecret)
    .update(payloadJson, 'utf8')
    .digest()
    .toString('base64url');
  return `${encodedPayload}.${signature}`;
}

function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

describe('encodeOAuthState / decodeOAuthState', () => {
  it('round-trips the payload', () => {
    const token = encodeOAuthState({
      nonce: 'nonce-1',
      cityId: CITY_ID,
      returnOrigin: RETURN_ORIGIN,
    });

    const result = decodeOAuthState(token);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.payload).toEqual({
      nonce: 'nonce-1',
      cityId: CITY_ID,
      returnOrigin: RETURN_ORIGIN,
      iat: expect.any(Number),
    } satisfies Record<keyof OAuthStatePayload, unknown>);
  });

  it('rejects a tampered signature', () => {
    const token = encodeOAuthState({
      nonce: 'nonce-2',
      cityId: CITY_ID,
      returnOrigin: RETURN_ORIGIN,
    });
    const [payload, signature] = token.split('.');
    const flipped = signature.startsWith('A')
      ? `B${signature.slice(1)}`
      : `A${signature.slice(1)}`;

    expect(decodeOAuthState(`${payload}.${flipped}`)).toEqual({
      ok: false,
      reason: 'BAD_SIGNATURE',
    });
  });

  it('rejects a signature of the wrong length', () => {
    const token = encodeOAuthState({
      nonce: 'nonce-3',
      cityId: CITY_ID,
      returnOrigin: RETURN_ORIGIN,
    });
    const [payload] = token.split('.');

    expect(decodeOAuthState(`${payload}.QUJD`)).toEqual({
      ok: false,
      reason: 'BAD_SIGNATURE',
    });
  });

  it('rejects a tampered payload kept with the original signature', () => {
    const token = encodeOAuthState({
      nonce: 'nonce-4',
      cityId: CITY_ID,
      returnOrigin: RETURN_ORIGIN,
    });
    const [, signature] = token.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({
        nonce: 'nonce-4',
        cityId: CITY_ID,
        returnOrigin: 'https://evil.com',
        iat: nowInSeconds(),
      }),
      'utf8',
    ).toString('base64url');

    expect(decodeOAuthState(`${forgedPayload}.${signature}`)).toEqual({
      ok: false,
      reason: 'BAD_SIGNATURE',
    });
  });

  it('rejects a correctly signed token older than the TTL', () => {
    const token = signToken(
      JSON.stringify({
        nonce: 'nonce-5',
        cityId: CITY_ID,
        returnOrigin: RETURN_ORIGIN,
        iat: nowInSeconds() - OAUTH_STATE_MAX_AGE_SECONDS - 1,
      }),
    );

    expect(decodeOAuthState(token)).toEqual({ ok: false, reason: 'EXPIRED' });
  });

  it('accepts a correctly signed token inside the TTL', () => {
    const token = signToken(
      JSON.stringify({
        nonce: 'nonce-6',
        cityId: CITY_ID,
        returnOrigin: RETURN_ORIGIN,
        iat: nowInSeconds() - OAUTH_STATE_MAX_AGE_SECONDS + 30,
      }),
    );

    expect(decodeOAuthState(token).ok).toBe(true);
  });

  it.each([
    ['no separator', 'not-a-token'],
    ['empty payload segment', '.c2lnbmF0dXJl'],
    ['too many segments', 'a.b.c'],
    ['payload that is not valid JSON', signToken('not-json')],
    ['payload that is not an object', signToken('"a string"')],
    [
      'payload missing cityId',
      signToken(
        JSON.stringify({
          nonce: 'nonce-7',
          returnOrigin: RETURN_ORIGIN,
          iat: nowInSeconds(),
        }),
      ),
    ],
    [
      'payload with empty returnOrigin',
      signToken(
        JSON.stringify({
          nonce: 'nonce-8',
          cityId: CITY_ID,
          returnOrigin: '',
          iat: nowInSeconds(),
        }),
      ),
    ],
    [
      'payload with non-numeric iat',
      signToken(
        JSON.stringify({
          nonce: 'nonce-9',
          cityId: CITY_ID,
          returnOrigin: RETURN_ORIGIN,
          iat: 'yesterday',
        }),
      ),
    ],
  ])('rejects a malformed token: %s', (_label, token) => {
    expect(decodeOAuthState(token)).toEqual({ ok: false, reason: 'MALFORMED' });
  });
});

describe('createOAuthNonce', () => {
  it('returns a unique uuid', () => {
    const first = createOAuthNonce();
    const second = createOAuthNonce();

    expect(first).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(first).not.toBe(second);
  });
});
