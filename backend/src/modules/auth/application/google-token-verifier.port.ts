export interface GoogleIdTokenPayload {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

export abstract class GoogleTokenVerifier {
  abstract verify(idToken: string): Promise<GoogleIdTokenPayload | null>;
}

