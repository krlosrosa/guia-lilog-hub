import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

import {
  GoogleTokenVerifier,
  type GoogleIdTokenPayload,
} from '~/modules/auth/application/google-token-verifier.port';

@Injectable()
export class GoogleOAuthTokenVerifier extends GoogleTokenVerifier {
  private readonly client: OAuth2Client;

  constructor(private readonly configService: ConfigService) {
    super();
    this.client = new OAuth2Client(
      this.configService.getOrThrow<string>('GOOGLE_CLIENT_ID'),
    );
  }

  async verify(idToken: string): Promise<GoogleIdTokenPayload | null> {
    const ticket = await this.client.verifyIdToken({
      idToken,
      audience: this.configService.getOrThrow<string>('GOOGLE_CLIENT_ID'),
    });

    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) {
      return null;
    }

    return {
      sub: payload.sub,
      email: payload.email,
      emailVerified: payload.email_verified === true,
      name: payload.name,
    };
  }
}

