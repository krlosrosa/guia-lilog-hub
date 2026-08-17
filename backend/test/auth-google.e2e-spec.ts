import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { DrizzleService } from '~/core/database/drizzle.service';
import { GoogleTokenVerifier } from '~/modules/auth/application/google-token-verifier.port';
import {
  ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
  GOOGLE_TOKEN_INVALID_REASON,
  INVALID_CREDENTIALS_REASON,
} from '~/modules/auth/domain/auth-reason-codes';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';

const OWNER_EMAIL = 'owner@example.com';
const GOOGLE_SUB = 'google-sub-fixture';
const ID_TOKEN = 'fixture-id-token';

describe('Auth Google (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  const googleTokenVerifierMock = {
    verify: vi.fn(),
  };

  const usersByEmail = new Map<string, User>();
  const ownersByUserId = new Map<string, EstablishmentOwner>();

  const userRepositoryMock = {
    findByEmail: vi.fn(async (email: string) => usersByEmail.get(email) ?? null),
    findById: vi.fn(async (id: string) => {
      for (const user of usersByEmail.values()) {
        if (user.id === id) {
          return user;
        }
      }
      return null;
    }),
    save: vi.fn(async (user: User) => {
      usersByEmail.set(user.email.toString(), user);
      return user;
    }),
  };

  const establishmentOwnerRepositoryMock = {
    findByUserId: vi.fn(
      async (userId: string) => ownersByUserId.get(userId) ?? null,
    ),
    save: vi.fn(async (owner: EstablishmentOwner) => {
      ownersByUserId.set(owner.userId, owner);
      return owner;
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {},
        onModuleInit: async (): Promise<void> => undefined,
        onModuleDestroy: async (): Promise<void> => undefined,
      })
      .overrideProvider(UserRepository)
      .useValue(userRepositoryMock)
      .overrideProvider(EstablishmentOwnerRepository)
      .useValue(establishmentOwnerRepositoryMock)
      .overrideProvider(GoogleTokenVerifier)
      .useValue(googleTokenVerifierMock)
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: (): boolean => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    jwtService = moduleRef.get(JwtService);
  });

  beforeEach(() => {
    usersByEmail.clear();
    ownersByUserId.clear();
    vi.clearAllMocks();
    googleTokenVerifierMock.verify.mockResolvedValue({
      sub: GOOGLE_SUB,
      email: OWNER_EMAIL,
      emailVerified: true,
      name: 'Owner Name',
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns JWT and creates owner on first Google login', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ idToken: ID_TOKEN })
      .expect(200);

    expect(response.body.accessToken).toBeTypeOf('string');
    expect(response.body.user).toMatchObject({
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    });

    expect(userRepositoryMock.save).toHaveBeenCalledTimes(1);
    expect(establishmentOwnerRepositoryMock.save).toHaveBeenCalledTimes(1);

    const payload = jwtService.decode(response.body.accessToken) as {
      sub: string;
      email: string;
      role: string;
    };
    expect(payload.email).toBe(OWNER_EMAIL);
    expect(payload.role).toBe('ESTABLISHMENT_OWNER');
  });

  it('reuses the same account on second Google login', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ idToken: ID_TOKEN })
      .expect(200);

    const second = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ idToken: ID_TOKEN })
      .expect(200);

    expect(second.body.user.id).toBe(first.body.user.id);
    expect(userRepositoryMock.save).toHaveBeenCalledTimes(1);
    expect(establishmentOwnerRepositoryMock.save).toHaveBeenCalledTimes(1);
  });

  it('returns 409 when email belongs to SUPER_ADMIN', async () => {
    usersByEmail.set(
      OWNER_EMAIL,
      new User({
        email: OWNER_EMAIL,
        passwordHash: 'hash',
        role: 'SUPER_ADMIN',
      }),
    );

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ idToken: ID_TOKEN })
      .expect(409);

    expect(response.body.reason).toBe(
      ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
    );
  });

  it('returns 401 INVALID_CREDENTIALS when owner is inactive', async () => {
    const existingUser = User.createGoogleOwner({
      email: OWNER_EMAIL,
      externalId: GOOGLE_SUB,
    });
    usersByEmail.set(OWNER_EMAIL, existingUser);
    ownersByUserId.set(
      existingUser.id,
      new EstablishmentOwner({
        userId: existingUser.id,
        name: 'Owner Name',
        isActive: false,
      }),
    );

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ idToken: ID_TOKEN })
      .expect(401);

    expect(response.body.reason).toBe(INVALID_CREDENTIALS_REASON);
  });

  it('returns 401 GOOGLE_TOKEN_INVALID for unverified email', async () => {
    googleTokenVerifierMock.verify.mockResolvedValue({
      sub: GOOGLE_SUB,
      email: OWNER_EMAIL,
      emailVerified: false,
      name: 'Owner Name',
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ idToken: ID_TOKEN })
      .expect(401);

    expect(response.body.reason).toBe(GOOGLE_TOKEN_INVALID_REASON);
  });
});

