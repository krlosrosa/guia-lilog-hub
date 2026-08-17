import '../../../scripts/load-env.mjs';

import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import Redis from 'ioredis';
import { Pool } from 'pg';

import * as schema from '~/core/database/schema';
import { users } from '~/core/database/schema/users.schema';

const BCRYPT_COST = 12;

async function clearLoginLock(email: string): Promise<void> {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    return;
  }

  const redis = new Redis(redisUrl, { maxRetriesPerRequest: 3 });
  try {
    const key = `login:fail:${email.trim().toLowerCase()}`;
    await redis.del(key);
  } finally {
    await redis.quit();
  }
}

async function main(): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL;
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const databaseUrl = process.env.DATABASE_URL;

  if (!email || !password || !databaseUrl) {
    throw new Error(
      'SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD and DATABASE_URL are required',
    );
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool, { schema });

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(users)
      .set({
        passwordHash,
        role: 'SUPER_ADMIN',
        mustChangePassword: true,
        updatedAt: new Date(),
      })
      .where(eq(users.email, email));
  } else {
    await db.insert(users).values({
      email,
      passwordHash,
      role: 'SUPER_ADMIN',
      mustChangePassword: true,
    });
  }

  await clearLoginLock(email);

  await pool.end();
}

main().catch((error: unknown) => {
  if (error instanceof Error && error.cause) {
    process.stderr.write(`${error.message}\n${String(error.cause)}\n`);
  } else {
    process.stderr.write(`${String(error)}\n`);
  }
  process.exit(1);
});
