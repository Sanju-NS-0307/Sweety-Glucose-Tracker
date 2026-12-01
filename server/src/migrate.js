import 'dotenv/config';
import { pool } from './db.js';
import { runMigrations } from './migration-runner.js';

try {
  await runMigrations(pool);
  console.log('Database migrations are up to date.');
} catch (error) {
  console.error('Could not apply database migrations:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
