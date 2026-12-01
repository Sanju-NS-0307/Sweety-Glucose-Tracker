import 'dotenv/config';
import { pool, store } from './db.js';
import { seedData } from './seed-data.js';

try {
  const result = await seedData(store, {
    name: process.env.SEED_NAME,
    email: process.env.SEED_EMAIL,
    password: process.env.SEED_PASSWORD,
    timeZone: process.env.APP_TIME_ZONE || 'UTC',
  });
  console.log(`Seed account ready: ${result.email}. Sample readings are synthetic.`);
} catch (error) {
  console.error('Could not seed database:', error.message);
  process.exitCode = 1;
} finally { await pool.end(); }
