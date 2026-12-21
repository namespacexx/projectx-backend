import { Global, Inject, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePg, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite, PgliteDatabase } from 'drizzle-orm/pglite';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Pool } from 'pg';
import { BOOTSTRAP_SQL } from './bootstrap';
import * as schema from './schema';
import { seedIfEmpty } from './seed';

export const DRIZZLE_DB = Symbol('DRIZZLE_DB');
export type AppDatabase = NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>;

interface DbConnectionHolder {
  db: AppDatabase;
  close: () => Promise<void>;
  execSql: (sqlText: string) => Promise<void>;
}

const DB_HOLDER = Symbol('DB_HOLDER');

async function createDbHolder(): Promise<DbConnectionHolder> {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    const useSsl =
      process.env.DB_SSL === 'true' ||
      databaseUrl.includes('supabase.co') ||
      databaseUrl.includes('supabase.com') ||
      databaseUrl.includes('sslmode=require');

    const pool = new Pool({
      connectionString: databaseUrl,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    const db = drizzlePg(pool, { schema });
    return {
      db,
      execSql: async (sqlText: string) => {
        await pool.query(sqlText);
      },
      close: async () => {
        await pool.end();
      },
    };
  }

  const dataDir = process.env.PGLITE_DATA_DIR?.trim() || './data/pgdata';
  let pglite: PGlite;

  if (dataDir === 'memory://') {
    pglite = new PGlite();
  } else {
    const resolvedDir = path.resolve(process.cwd(), dataDir);
    fs.mkdirSync(resolvedDir, { recursive: true });
    pglite = new PGlite(resolvedDir);
  }

  await pglite.waitReady;
  const db = drizzlePglite(pglite, { schema });

  return {
    db,
    execSql: async (sqlText: string) => {
      await pglite.exec(sqlText);
    },
    close: async () => {
      await pglite.close();
    },
  };
}

@Global()
@Module({
  providers: [
    {
      provide: DB_HOLDER,
      useFactory: async (): Promise<DbConnectionHolder> => {
        const holder = await createDbHolder();
        await holder.execSql(BOOTSTRAP_SQL);
        if (process.env.DISABLE_AUTO_SEED !== 'true') {
          await seedIfEmpty(holder.db);
        }
        return holder;
      },
    },
    {
      provide: DRIZZLE_DB,
      inject: [DB_HOLDER],
      useFactory: (holder: DbConnectionHolder): AppDatabase => holder.db,
    },
  ],
  exports: [DRIZZLE_DB],
})
export class DatabaseModule implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(DB_HOLDER) private readonly holder: DbConnectionHolder) {}

  onModuleInit(): void {
    // Database bootstrap and optional seeding run in the factory before services initialize.
  }

  async onModuleDestroy(): Promise<void> {
    await this.holder.close();
  }
}
