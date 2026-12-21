import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { DRIZZLE_DB, type AppDatabase } from './db.module';
import { seedIfEmpty } from './seed';

async function run(): Promise<void> {
  process.env.DISABLE_AUTO_SEED = 'true';
  const app = await NestFactory.createApplicationContext(AppModule);
  const db = app.get<AppDatabase>(DRIZZLE_DB);
  const seeded = await seedIfEmpty(db);
  console.log(seeded ? 'Database seeded successfully.' : 'Database already contains data.');
  await app.close();
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
