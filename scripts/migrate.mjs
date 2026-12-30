import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { setTimeout } from 'node:timers/promises';
import dotenv from 'dotenv';
import dotenvExpand from 'dotenv-expand';
import pg from 'pg';

const cli = fileURLToPath(new URL('../node_modules/.bin/prisma', import.meta.url));
const baseline = '20261230T1456_baseline';

dotenvExpand.expand(dotenv.config({ quiet: true }));

async function prisma(...args) {
  const child = spawn(process.execPath, [cli, ...args], { stdio: 'inherit' });
  const [code, signal] = await once(child, 'exit');
  if (code !== 0) {
    throw new Error(`Prisma ${args.slice(0, 2).join(' ')} failed (${signal ?? code})`);
  }
}

async function connect() {
  const retryable = ['ECONNREFUSED', 'EAI_AGAIN', 'ENOTFOUND', '57P03'];
  for (let attempt = 1; ; attempt++) {
    const client = new pg.Client({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5000,
    });
    try {
      await client.connect();
      return client;
    } catch (error) {
      await client.end();
      if (attempt === 15 || !retryable.includes(error.code)) throw error;
      await setTimeout(2000);
    }
  }
}

async function migrate(client) {
  // Serialize startup across replicas while a legacy database is signed and migrated.
  await client.query("SELECT pg_advisory_lock(hashtext('wapy.dev:prisma-migrate'))");
  const { rows: [state] } = await client.query(`
    SELECT
      to_regclass('prisma.signatures') IS NOT NULL AS signatures,
      to_regclass('public._prisma_migrations') IS NOT NULL AS legacy,
      EXISTS (
        SELECT 1
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'f', 'v', 'm', 'S')
      ) AS occupied
  `);

  const signed = state.signatures && (await client.query(
    "SELECT 1 FROM prisma.signatures WHERE space = 'app'",
  )).rowCount > 0;

  if (!signed && state.occupied) {
    if (!state.legacy) {
      throw new Error('Public schema is already populated and has no Prisma migration history');
    }
    await prisma('db', 'sign', baseline, '--no-advance-ref');
  }

  await prisma('db', 'migrate', '--no-advance-ref');
  await prisma('db', 'verify');
}

try {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const client = await connect();
  try {
    await migrate(client);
  } finally {
    await client.end();
  }
} catch (error) {
  console.error(`Database initialization failed: ${error.message}`);
  process.exitCode = 1;
}
