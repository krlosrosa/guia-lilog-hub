import { ConfigModule } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import { eq, inArray, sql } from 'drizzle-orm';

import { envValidationSchema } from '~/core/config/env.validation';
import { DatabaseModule } from '~/core/database/database.module';
import { DrizzleService } from '~/core/database/drizzle.service';
import { asaasCustomers } from '~/core/database/schema/asaas-customers.schema';
import { cities } from '~/core/database/schema/cities.schema';
import { establishmentOwners } from '~/core/database/schema/establishment-owners.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { invoices } from '~/core/database/schema/invoices.schema';
import { subscriptions } from '~/core/database/schema/subscriptions.schema';
import { users } from '~/core/database/schema/users.schema';
import { DrizzleFranchiseeCommissionSourceRepository } from '~/modules/billing/infra/gateways/repositories/drizzle-franchisee-commission-source.repository';

const CITY_A_ID = 'a0150001-0001-4001-8001-000000000001';
const CITY_B_ID = 'a0150001-0001-4001-8001-000000000002';
const CITY_OTHER_ID = 'a0150001-0001-4001-8001-000000000003';

const USER_A_ID = 'a0150002-0002-4002-8002-000000000001';
const USER_B_ID = 'a0150002-0002-4002-8002-000000000002';
const USER_OTHER_ID = 'a0150002-0002-4002-8002-000000000003';

const OWNER_A_ID = 'a0150003-0003-4003-8003-000000000001';
const OWNER_B_ID = 'a0150003-0003-4003-8003-000000000002';
const OWNER_OTHER_ID = 'a0150003-0003-4003-8003-000000000003';

const ESTABLISHMENT_A_ID = 'a0150004-0004-4004-8004-000000000001';
const ESTABLISHMENT_B_ID = 'a0150004-0004-4004-8004-000000000002';
const ESTABLISHMENT_OTHER_ID = 'a0150004-0004-4004-8004-000000000003';

const SUBSCRIPTION_B_ID = 'a0150005-0005-4005-8005-000000000001';

const ASAAS_CUSTOMER_A = 'cus_f015_scoped_a';
const ASAAS_CUSTOMER_B = 'cus_f015_scoped_b';
const ASAAS_CUSTOMER_OTHER = 'cus_f015_out_of_scope';

const PAYMENT_INVOICE_A = 'pay_f015_invoice_a';
const PAYMENT_SUBSCRIPTION_B = 'pay_f015_subscription_b';
const ASAAS_SUBSCRIPTION_B = 'sub_f015_subscription_b';

describe('DrizzleFranchiseeCommissionSourceRepository (integration)', () => {
  let moduleRef: TestingModule;
  let drizzleService: DrizzleService;
  let repository: DrizzleFranchiseeCommissionSourceRepository;
  let dbReady = false;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validationSchema: envValidationSchema,
        }),
        DatabaseModule,
      ],
      providers: [DrizzleFranchiseeCommissionSourceRepository],
    }).compile();

    drizzleService = moduleRef.get(DrizzleService);
    repository = moduleRef.get(DrizzleFranchiseeCommissionSourceRepository);
    await drizzleService.onModuleInit();

    try {
      await drizzleService.db.execute(sql`SELECT 1`);
      dbReady = true;
      await seedFixtures(drizzleService);
    } catch {
      dbReady = false;
    }
  });

  afterAll(async () => {
    if (dbReady) {
      await cleanupFixtures(drizzleService);
    }

    await moduleRef.close();
  });

  it('listScopedCustomers returns distinct asaas customers only for scoped cities', async (ctx) => {
    if (!dbReady) {
      ctx.skip();
    }

    const scoped = await repository.listScopedCustomers([CITY_A_ID, CITY_B_ID]);

    expect(scoped.sort()).toEqual(
      [ASAAS_CUSTOMER_A, ASAAS_CUSTOMER_B].sort(),
    );
    expect(scoped).not.toContain(ASAAS_CUSTOMER_OTHER);
  });

  it('listScopedCustomers returns empty list when cityIds is empty', async (ctx) => {
    if (!dbReady) {
      ctx.skip();
    }

    await expect(repository.listScopedCustomers([])).resolves.toEqual([]);
  });

  it('resolveAttribution maps payment to establishment via invoice', async (ctx) => {
    if (!dbReady) {
      ctx.skip();
    }

    const attribution = await repository.resolveAttribution([PAYMENT_INVOICE_A]);

    expect(attribution.get(PAYMENT_INVOICE_A)).toEqual({
      establishmentId: ESTABLISHMENT_A_ID,
      establishmentName: 'Estabelecimento F015 A',
      cityId: CITY_A_ID,
    });
  });

  it('resolveAttribution falls back to subscription when invoice is missing', async (ctx) => {
    if (!dbReady) {
      ctx.skip();
    }

    const attribution = await repository.resolveAttribution(
      [PAYMENT_SUBSCRIPTION_B],
      {
        asaasSubscriptionIdsByPaymentId: new Map([
          [PAYMENT_SUBSCRIPTION_B, ASAAS_SUBSCRIPTION_B],
        ]),
      },
    );

    expect(attribution.get(PAYMENT_SUBSCRIPTION_B)).toEqual({
      establishmentId: ESTABLISHMENT_B_ID,
      establishmentName: 'Estabelecimento F015 B',
      cityId: CITY_B_ID,
    });
  });

  it('resolveAttribution ignores payments with no local attribution', async (ctx) => {
    if (!dbReady) {
      ctx.skip();
    }

    const attribution = await repository.resolveAttribution([
      'pay_f015_unknown',
    ]);

    expect(attribution.size).toBe(0);
  });
});

async function seedFixtures(drizzleService: DrizzleService): Promise<void> {
  await drizzleService.db.insert(users).values([
    {
      id: USER_A_ID,
      email: 'f015-owner-a@example.com',
      passwordHash: 'hash',
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    },
    {
      id: USER_B_ID,
      email: 'f015-owner-b@example.com',
      passwordHash: 'hash',
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    },
    {
      id: USER_OTHER_ID,
      email: 'f015-owner-other@example.com',
      passwordHash: 'hash',
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    },
  ]);

  await drizzleService.db.insert(cities).values([
    {
      id: CITY_A_ID,
      name: 'Cidade F015 A',
      stateCode: 'SP',
      slug: 'cidade-f015-a',
    },
    {
      id: CITY_B_ID,
      name: 'Cidade F015 B',
      stateCode: 'SP',
      slug: 'cidade-f015-b',
    },
    {
      id: CITY_OTHER_ID,
      name: 'Cidade F015 Other',
      stateCode: 'RJ',
      slug: 'cidade-f015-other',
    },
  ]);

  await drizzleService.db.insert(establishmentOwners).values([
    {
      id: OWNER_A_ID,
      userId: USER_A_ID,
      name: 'Owner F015 A',
      phone: '11999990001',
    },
    {
      id: OWNER_B_ID,
      userId: USER_B_ID,
      name: 'Owner F015 B',
      phone: '11999990002',
    },
    {
      id: OWNER_OTHER_ID,
      userId: USER_OTHER_ID,
      name: 'Owner F015 Other',
      phone: '11999990003',
    },
  ]);

  await drizzleService.db.insert(establishments).values([
    {
      id: ESTABLISHMENT_A_ID,
      ownerId: OWNER_A_ID,
      cityId: CITY_A_ID,
      name: 'Estabelecimento F015 A',
      slug: 'est-f015-a',
    },
    {
      id: ESTABLISHMENT_B_ID,
      ownerId: OWNER_B_ID,
      cityId: CITY_B_ID,
      name: 'Estabelecimento F015 B',
      slug: 'est-f015-b',
    },
    {
      id: ESTABLISHMENT_OTHER_ID,
      ownerId: OWNER_OTHER_ID,
      cityId: CITY_OTHER_ID,
      name: 'Estabelecimento F015 Other',
      slug: 'est-f015-other',
    },
  ]);

  await drizzleService.db.insert(asaasCustomers).values([
    {
      ownerId: OWNER_A_ID,
      asaasCustomerId: ASAAS_CUSTOMER_A,
    },
    {
      ownerId: OWNER_B_ID,
      asaasCustomerId: ASAAS_CUSTOMER_B,
    },
    {
      ownerId: OWNER_OTHER_ID,
      asaasCustomerId: ASAAS_CUSTOMER_OTHER,
    },
  ]);

  await drizzleService.db.insert(subscriptions).values({
    id: SUBSCRIPTION_B_ID,
    establishmentId: ESTABLISHMENT_B_ID,
    kind: 'BASE',
    status: 'ACTIVE',
    billingType: 'PIX',
    contractedPrice: '99.90',
    asaasSubscriptionId: ASAAS_SUBSCRIPTION_B,
  });

  await drizzleService.db.insert(invoices).values({
    asaasPaymentId: PAYMENT_INVOICE_A,
    establishmentId: ESTABLISHMENT_A_ID,
    cityId: CITY_A_ID,
    amount: '49.90',
    billingType: 'PIX',
    status: 'RECEIVED',
    dueDate: '2026-08-01',
  });
}

async function cleanupFixtures(drizzleService: DrizzleService): Promise<void> {
  await drizzleService.db
    .delete(invoices)
    .where(inArray(invoices.asaasPaymentId, [PAYMENT_INVOICE_A]));
  await drizzleService.db
    .delete(subscriptions)
    .where(eq(subscriptions.id, SUBSCRIPTION_B_ID));
  await drizzleService.db
    .delete(asaasCustomers)
    .where(
      inArray(asaasCustomers.asaasCustomerId, [
        ASAAS_CUSTOMER_A,
        ASAAS_CUSTOMER_B,
        ASAAS_CUSTOMER_OTHER,
      ]),
    );
  await drizzleService.db
    .delete(establishments)
    .where(
      inArray(establishments.id, [
        ESTABLISHMENT_A_ID,
        ESTABLISHMENT_B_ID,
        ESTABLISHMENT_OTHER_ID,
      ]),
    );
  await drizzleService.db
    .delete(establishmentOwners)
    .where(
      inArray(establishmentOwners.id, [
        OWNER_A_ID,
        OWNER_B_ID,
        OWNER_OTHER_ID,
      ]),
    );
  await drizzleService.db
    .delete(cities)
    .where(
      inArray(cities.id, [CITY_A_ID, CITY_B_ID, CITY_OTHER_ID]),
    );
  await drizzleService.db
    .delete(users)
    .where(
      inArray(users.id, [USER_A_ID, USER_B_ID, USER_OTHER_ID]),
    );
}
