import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  GoogleTokenVerifier,
  type GoogleIdTokenPayload,
} from '~/modules/auth/application/google-token-verifier.port';

export const FIXTURE_GOOGLE_ID_TOKEN = 'fixture-id-token';
export const FIXTURE_GOOGLE_SUB = 'google-sub-fixture';
export const FIXTURE_GOOGLE_OWNER_EMAIL = 'e2e-establishment-owner@example.com';

@Injectable()
export class FixtureGoogleTokenVerifier extends GoogleTokenVerifier {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  async verify(idToken: string): Promise<GoogleIdTokenPayload | null> {
    if (this.configService.get<string>('E2E_MOCK_GOOGLE') !== 'true') {
      return null;
    }

    if (idToken !== FIXTURE_GOOGLE_ID_TOKEN) {
      return null;
    }

    return {
      sub: FIXTURE_GOOGLE_SUB,
      email: FIXTURE_GOOGLE_OWNER_EMAIL,
      emailVerified: true,
      name: 'E2E Establishment Owner',
    };
  }
}
