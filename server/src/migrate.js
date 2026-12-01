import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

try {
  const migrationPath = new URL('../db/migrations/001_create_glucose_readings.sql', import.meta.url);
  const sql = await readFile(fileURLToPath(migrationPath), 'utf8');
  await pool.query(sql);
  console.log('Database is ready.');
} catch (error) {
  console.error('Could not apply database migration:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}

