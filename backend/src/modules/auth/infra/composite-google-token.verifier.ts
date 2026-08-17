import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  GoogleTokenVerifier,
  type GoogleIdTokenPayload,
} from '~/modules/auth/application/google-token-verifier.port';
import { FixtureGoogleTokenVerifier } from '~/modules/auth/infra/fixture-google-token.verifier';
import { GoogleOAuthTokenVerifier } from '~/modules/auth/infra/google-oauth-token.verifier';

@Injectable()
export class CompositeGoogleTokenVerifier extends GoogleTokenVerifier {
  private readonly fixtureVerifier: FixtureGoogleTokenVerifier;
  private oauthVerifier: GoogleOAuthTokenVerifier | null = null;

  constructor(private readonly configService: ConfigService) {
    super();
    this.fixtureVerifier = new FixtureGoogleTokenVerifier(configService);
  }

  async verify(idToken: string): Promise<GoogleIdTokenPayload | null> {
    const fixturePayload = await this.fixtureVerifier.verify(idToken);
    if (fixturePayload) {
      return fixturePayload;
    }

    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
    if (!clientId) {
      return null;
    }

    if (!this.oauthVerifier) {
      this.oauthVerifier = new GoogleOAuthTokenVerifier(this.configService);
    }

    try {
      return await this.oauthVerifier.verify(idToken);
    } catch {
      return null;
    }
  }
}
