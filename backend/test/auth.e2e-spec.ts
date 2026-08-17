import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import {
  INVALID_CREDENTIALS_REASON,
  LOGIN_LOCKED_REASON,
} from '~/modules/auth/domain/auth-reason-codes';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';

const TEST_EMAIL = 'super.admin@example.com';
const VALID_PASSWORD = 'ValidPass1!';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  const loginLockServiceMock = {
    isLocked: vi.fn().mockResolvedValue(false),
    recordFailure: vi.fn().mockResolvedValue(undefined),
    clearFailures: vi.fn().mockResolvedValue(undefined),
    onModuleInit: vi.fn(),
    onModuleDestroy: vi.fn(),
  };

  const seededUser = new User({
    id: '11111111-1111-4111-8111-111111111111',
    email: TEST_EMAIL,
    passwordHash: '$2b$12$hashed',
    role: 'SUPER_ADMIN',
    mustChangePassword: true,
  });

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
      .useValue({
        findByEmail: vi.fn(async (email: string) =>
          email === TEST_EMAIL ? seededUser : null,
        ),
        findById: vi.fn(async (id: string) =>
          id === seededUser.id ? seededUser : null,
        ),
        save: vi.fn(async (user: User) => user),
      })
      .overrideProvider(PasswordHasher)
      .useValue({
        compare: vi.fn(async (plain: string) => plain === VALID_PASSWORD),
        hash: vi.fn(async (plain: string) => `hashed:${plain}`),
      })
      .overrideProvider(LoginLockService)
      .useValue(loginLockServiceMock)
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

  afterAll(async () => {
    await app.close();
  });

  it('returns JWT on valid login', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: TEST_EMAIL, password: VALID_PASSWORD })
      .expect(200);

    expect(response.body.accessToken).toBeTypeOf('string');
    expect(response.body.user).toMatchObject({
      id: seededUser.id,
      email: TEST_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const payload = jwtService.decode(response.body.accessToken) as {
      sub: string;
      email: string;
      role: string;
      exp: number;
      iat: number;
    };
    expect(payload.sub).toBe(seededUser.id);
    expect(payload.email).toBe(TEST_EMAIL);
    expect(payload.role).toBe('SUPER_ADMIN');
    expect(payload.exp - payload.iat).toBe(2 * 60 * 60);
  });

  it('returns 401 INVALID_CREDENTIALS for wrong password', async () => {
    loginLockServiceMock.isLocked.mockResolvedValue(false);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: TEST_EMAIL, password: 'wrong-password' })
      .expect(401);

    expect(response.body.reason).toBe(INVALID_CREDENTIALS_REASON);
    expect(loginLockServiceMock.recordFailure).toHaveBeenCalledWith(TEST_EMAIL);
  });

  it('returns 429 LOGIN_LOCKED when the account is locked', async () => {
    loginLockServiceMock.isLocked.mockResolvedValue(true);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: TEST_EMAIL, password: VALID_PASSWORD })
      .expect(429);

    expect(response.body.reason).toBe(LOGIN_LOCKED_REASON);
  });

  it('returns 401 without token on change-password', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .send({
        currentPassword: VALID_PASSWORD,
        newPassword: 'NewValidPass1!',
      })
      .expect(401);

    expect(response.body.reason).toBe('UNAUTHORIZED');
  });

  it('returns 403 when JWT role is not SUPER_ADMIN', async () => {
    const token = jwtService.sign({
      sub: seededUser.id,
      email: TEST_EMAIL,
      role: 'OTHER',
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: VALID_PASSWORD,
        newPassword: 'NewValidPass1!',
      })
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });
});
