import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { DrizzleService } from '~/core/database/drizzle.service';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';

const SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_EMAIL = 'super.admin@example.com';
const FRANCHISEE_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_EMAIL = 'franqueado@example.com';
const OWNER_USER_ID = '33333333-3333-4333-8333-333333333333';
const OWNER_EMAIL = 'owner@example.com';

describe('Establishment owner portal (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  const usersById = new Map<string, User>();
  const ownersByUserId = new Map<string, EstablishmentOwner>();

  const userRepositoryMock = {
    findByEmail: vi.fn(async (email: string) => {
      for (const user of usersById.values()) {
        if (user.email.toString() === email) {
          return user;
        }
      }
      return null;
    }),
    findById: vi.fn(async (id: string) => usersById.get(id) ?? null),
    save: vi.fn(async (user: User) => {
      usersById.set(user.id, user);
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
    const ownerUser = new User({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      passwordHash: null,
      authProvider: 'GOOGLE',
      externalId: 'google-sub-owner',
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    });
    const franchiseeUser = new User({
      id: FRANCHISEE_USER_ID,
      email: FRANCHISEE_EMAIL,
      passwordHash: '$2b$12$hashed',
      role: 'FRANCHISEE',
    });
    const superAdminUser = new User({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      passwordHash: '$2b$12$hashed',
      role: 'SUPER_ADMIN',
    });

    usersById.set(ownerUser.id, ownerUser);
    usersById.set(franchiseeUser.id, franchiseeUser);
    usersById.set(superAdminUser.id, superAdminUser);

    ownersByUserId.set(
      OWNER_USER_ID,
      EstablishmentOwner.createNew({
        userId: OWNER_USER_ID,
        name: 'Owner Name',
      }),
    );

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

  function tokenFor(user: {
    id: string;
    email: string;
    role: string;
  }): string {
    return jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  it('returns owner profile on GET /establishment-owner/me', async () => {
    const token = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/establishment-owner/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual({
      name: 'Owner Name',
      email: OWNER_EMAIL,
      phone: null,
      profileComplete: false,
    });
  });

  it('updates phone on PATCH /establishment-owner/me', async () => {
    const token = tokenFor({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      role: 'ESTABLISHMENT_OWNER',
    });

    const response = await request(app.getHttpServer())
      .patch('/api/v1/establishment-owner/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '(11) 98765-4321' })
      .expect(200);

    expect(response.body).toEqual({
      name: 'Owner Name',
      email: OWNER_EMAIL,
      phone: '11987654321',
      profileComplete: true,
    });

    expect(establishmentOwnerRepositoryMock.save).toHaveBeenCalled();
  });

  it('returns 403 on GET /establishment-owner/me for SUPER_ADMIN', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/establishment-owner/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });

  it('returns 403 on GET /establishment-owner/me for FRANCHISEE', async () => {
    const token = tokenFor({
      id: FRANCHISEE_USER_ID,
      email: FRANCHISEE_EMAIL,
      role: 'FRANCHISEE',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/establishment-owner/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });

  it('returns 403 on PATCH /establishment-owner/me for FRANCHISEE', async () => {
    const token = tokenFor({
      id: FRANCHISEE_USER_ID,
      email: FRANCHISEE_EMAIL,
      role: 'FRANCHISEE',
    });

    const response = await request(app.getHttpServer())
      .patch('/api/v1/establishment-owner/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '11987654321' })
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });
});
