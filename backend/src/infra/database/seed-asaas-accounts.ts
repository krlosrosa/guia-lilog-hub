import '../../../scripts/load-env.mjs';

import bcrypt from 'bcrypt';
import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import * as schema from '~/core/database/schema';
import { cities } from '~/core/database/schema/cities.schema';
import { cityPrices } from '~/core/database/schema/city-prices.schema';
import {
  franchiseeCities,
  franchisees,
} from '~/core/database/schema/franchisees.schema';
import { users } from '~/core/database/schema/users.schema';

const BCRYPT_COST = 12;
const ASAAS_TIMEOUT_MS = 15_000;

type SubaccountType = 'CNPJ' | 'CPF';

interface SeedConfig {
  cityName: string;
  cityState: string;
  citySlug: string;
  monthlyPrice: string;
  franchiseeName: string;
  franchiseeEmail: string;
  franchiseePassword: string;
  franchiseePhone: string;
  commissionRate: string;
  subaccountType: SubaccountType;
  companyType: string;
}

interface AsaasSubaccount {
  id: string;
  walletId: string;
  apiKey: string;
}

function log(message: string): void {
  process.stdout.write(`${message}\n`);
}

function loadConfig(): SeedConfig {
  return {
    cityName: process.env.SEED_ASAAS_CITY_NAME ?? 'São Paulo',
    cityState: (process.env.SEED_ASAAS_CITY_STATE ?? 'SP').toUpperCase(),
    citySlug: (process.env.SEED_ASAAS_CITY_SLUG ?? 'sao-paulo').toLowerCase(),
    monthlyPrice: process.env.SEED_ASAAS_MONTHLY_PRICE ?? '99.90',
    franchiseeName:
      process.env.SEED_ASAAS_FRANCHISEE_NAME ?? 'Franqueado Split (seed)',
    franchiseeEmail:
      process.env.SEED_ASAAS_FRANCHISEE_EMAIL ??
      'franqueado.split@guia-comercial.test',
    franchiseePassword:
      process.env.SEED_ASAAS_FRANCHISEE_PASSWORD ?? 'Split@12345',
    franchiseePhone: process.env.SEED_ASAAS_FRANCHISEE_PHONE ?? '11999990000',
    commissionRate: process.env.SEED_ASAAS_COMMISSION_RATE ?? '10.00',
    subaccountType:
      (process.env.SEED_ASAAS_SUBACCOUNT_TYPE ?? 'CNPJ').toUpperCase() === 'CPF'
        ? 'CPF'
        : 'CNPJ',
    companyType: process.env.SEED_ASAAS_COMPANY_TYPE ?? 'MEI',
  };
}

function cpfCheckDigit(digits: number[], factorStart: number): number {
  let total = 0;
  let factor = factorStart;

  for (const digit of digits) {
    total += digit * factor;
    factor -= 1;
  }

  const remainder = total % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

// Generates a syntactically valid CPF (valid check digits). Asaas sandbox
// requires a well-formed cpfCnpj and rejects reusing one across subaccounts,
// so we mint a fresh one on every run.
function generateCpf(): string {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const firstDigit = cpfCheckDigit(base, 10);
  const secondDigit = cpfCheckDigit([...base, firstDigit], 11);
  return [...base, firstDigit, secondDigit].join('');
}

function cnpjCheckDigit(numbers: number[]): number {
  let total = 0;
  let weight = 2;

  for (let index = numbers.length - 1; index >= 0; index -= 1) {
    total += numbers[index] * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }

  const remainder = total % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

// Generates a syntactically valid CNPJ (branch 0001 + valid check digits).
function generateCnpj(): string {
  const base = Array.from({ length: 8 }, () => Math.floor(Math.random() * 10));
  const twelve = [...base, 0, 0, 0, 1];
  const firstDigit = cnpjCheckDigit(twelve);
  const secondDigit = cnpjCheckDigit([...twelve, firstDigit]);
  return [...twelve, firstDigit, secondDigit].join('');
}

async function createAsaasSubaccount(
  baseUrl: string,
  apiKey: string,
  config: SeedConfig,
): Promise<AsaasSubaccount> {
  const email = `split.seed.${Date.now()}@guia-comercial.test`;
  const isCnpj = config.subaccountType === 'CNPJ';
  const payload: Record<string, unknown> = {
    name: config.franchiseeName,
    email,
    loginEmail: email,
    cpfCnpj: isCnpj ? generateCnpj() : generateCpf(),
    mobilePhone: config.franchiseePhone,
    incomeValue: 5000,
    address: 'Av. Paulista',
    addressNumber: '1000',
    province: 'Bela Vista',
    postalCode: '01310100',
    ...(isCnpj
      ? { companyType: config.companyType }
      : { birthDate: '1990-01-01' }),
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ASAAS_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/accounts`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        access_token: apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const rawBody = await response.text();

    if (!response.ok) {
      if (response.status === 403 && /pessoa f[íi]sica|CPF/i.test(rawBody)) {
        throw new Error(
          [
            `Asaas POST /accounts returned 403: ${rawBody}`,
            '',
            'The authenticated Asaas account (ASAAS_API_KEY) is a CPF account and cannot create subaccounts.',
            'To create subaccounts, use a sandbox API key from a CNPJ (pessoa jurídica) account.',
            'Alternatively, set SEED_ASAAS_FAKE_WALLET=<walletId> to persist an existing walletId without calling POST /accounts.',
          ].join('\n'),
        );
      }

      throw new Error(
        `Asaas POST /accounts returned ${response.status}: ${rawBody}`,
      );
    }

    const body = JSON.parse(rawBody) as Record<string, unknown>;

    if (!body.walletId) {
      throw new Error(
        `Asaas POST /accounts succeeded but no walletId was returned: ${rawBody}`,
      );
    }

    return {
      id: String(body.id),
      walletId: String(body.walletId),
      apiKey: String(body.apiKey ?? ''),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const baseUrl = process.env.ASAAS_BASE_URL;
  const asaasApiKey = process.env.ASAAS_API_KEY;

  if (!databaseUrl || !baseUrl || !asaasApiKey) {
    throw new Error(
      'DATABASE_URL, ASAAS_BASE_URL and ASAAS_API_KEY are required',
    );
  }

  const config = loadConfig();
  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool, { schema });

  try {
    // 1. City (idempotent by name + state).
    const existingCity = await db
      .select({ id: cities.id })
      .from(cities)
      .where(
        and(
          eq(sql`lower(${cities.name})`, config.cityName.toLowerCase()),
          eq(sql`upper(${cities.stateCode})`, config.cityState),
        ),
      )
      .limit(1);

    let cityId: string;
    if (existingCity.length > 0) {
      cityId = existingCity[0].id;
      log(`City "${config.cityName}/${config.cityState}" already exists.`);
    } else {
      const [inserted] = await db
        .insert(cities)
        .values({
          name: config.cityName,
          stateCode: config.cityState,
          slug: config.citySlug,
          isActive: true,
        })
        .returning({ id: cities.id });
      cityId = inserted.id;
      log(`City "${config.cityName}/${config.cityState}" created.`);
    }

    // 2. City price (idempotent by city).
    const existingPrice = await db
      .select({ id: cityPrices.id })
      .from(cityPrices)
      .where(eq(cityPrices.cityId, cityId))
      .limit(1);

    if (existingPrice.length > 0) {
      log(`City price already set (kept as-is).`);
    } else {
      await db.insert(cityPrices).values({
        cityId,
        monthlyPrice: config.monthlyPrice,
      });
      log(`City price set to R$ ${config.monthlyPrice}.`);
    }

    // 3. Franchisee user (idempotent by email).
    const passwordHash = await bcrypt.hash(config.franchiseePassword, BCRYPT_COST);
    const existingUser = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, config.franchiseeEmail))
      .limit(1);

    let userId: string;
    if (existingUser.length > 0) {
      userId = existingUser[0].id;
      log(`Franchisee user "${config.franchiseeEmail}" already exists.`);
    } else {
      const [insertedUser] = await db
        .insert(users)
        .values({
          email: config.franchiseeEmail,
          passwordHash,
          role: 'FRANCHISEE',
          mustChangePassword: true,
        })
        .returning({ id: users.id });
      userId = insertedUser.id;
      log(`Franchisee user "${config.franchiseeEmail}" created.`);
    }

    // 4. Franchisee (idempotent by user).
    const existingFranchisee = await db
      .select({ id: franchisees.id, asaasWalletId: franchisees.asaasWalletId })
      .from(franchisees)
      .where(eq(franchisees.userId, userId))
      .limit(1);

    let franchiseeId: string;
    let currentWalletId: string | null;
    if (existingFranchisee.length > 0) {
      franchiseeId = existingFranchisee[0].id;
      currentWalletId = existingFranchisee[0].asaasWalletId;
      log(`Franchisee record already exists.`);
    } else {
      const [insertedFranchisee] = await db
        .insert(franchisees)
        .values({
          userId,
          name: config.franchiseeName,
          phone: config.franchiseePhone,
          commissionRate: config.commissionRate,
          isActive: true,
        })
        .returning({ id: franchisees.id });
      franchiseeId = insertedFranchisee.id;
      currentWalletId = null;
      log(`Franchisee record created.`);
    }

    // 5. Franchisee <-> city link (idempotent).
    const existingLink = await db
      .select({ id: franchiseeCities.id })
      .from(franchiseeCities)
      .where(
        and(
          eq(franchiseeCities.franchiseeId, franchiseeId),
          eq(franchiseeCities.cityId, cityId),
        ),
      )
      .limit(1);

    if (existingLink.length > 0) {
      log(`Franchisee is already linked to the city.`);
    } else {
      await db.insert(franchiseeCities).values({ franchiseeId, cityId });
      log(`Franchisee linked to the city.`);
    }

    // 6. Asaas subaccount + walletId (skip if already provisioned).
    const fakeWalletId = process.env.SEED_ASAAS_FAKE_WALLET?.trim();
    let walletId = currentWalletId;
    let subaccountApiKey: string | null = null;
    if (walletId) {
      log(`Franchisee already has walletId ${walletId} — skipping Asaas call.`);
    } else if (fakeWalletId) {
      walletId = fakeWalletId;
      await db
        .update(franchisees)
        .set({ asaasWalletId: walletId, updatedAt: new Date() })
        .where(eq(franchisees.id, franchiseeId));
      log(`Persisted provided walletId ${walletId} (SEED_ASAAS_FAKE_WALLET).`);
    } else {
      log(`Creating Asaas ${config.subaccountType} sandbox subaccount...`);
      const subaccount = await createAsaasSubaccount(baseUrl, asaasApiKey, config);
      walletId = subaccount.walletId;
      subaccountApiKey = subaccount.apiKey || null;

      await db
        .update(franchisees)
        .set({ asaasWalletId: walletId, updatedAt: new Date() })
        .where(eq(franchisees.id, franchiseeId));

      log(`Asaas subaccount created (accountId ${subaccount.id}).`);
    }

    log('');
    log('=== Split test seed ready ===');
    log(`City id:          ${cityId}`);
    log(`City price:       R$ ${config.monthlyPrice}`);
    log(`Franchisee id:    ${franchiseeId}`);
    log(`Franchisee login: ${config.franchiseeEmail} / ${config.franchiseePassword}`);
    log(`Commission rate:  ${config.commissionRate}%`);
    log(`Wallet id:        ${walletId}`);
    if (subaccountApiKey) {
      log('');
      log('Subaccount apiKey (shown only once — store it if you need it):');
      log(subaccountApiKey);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  if (error instanceof Error && error.cause) {
    process.stderr.write(`${error.message}\n${String(error.cause)}\n`);
  } else if (error instanceof Error) {
    process.stderr.write(`${error.message}\n`);
  } else {
    process.stderr.write(`${String(error)}\n`);
  }
  process.exitCode = 1;
});
