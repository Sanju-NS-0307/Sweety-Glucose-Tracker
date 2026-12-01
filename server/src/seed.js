import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool, store } from './db.js';
import { todayInTimeZone } from './dates.js';

try {
  const name = process.env.SEED_NAME?.trim();
  const email = process.env.SEED_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_PASSWORD;
  if (!name || !email || !password || Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Set SEED_NAME, SEED_EMAIL, and an 8–72 byte SEED_PASSWORD before running the seed command.');
  }
  let user = await store.findUserByEmail(email);
  if (!user) {
    const passwordHash = await bcrypt.hash(password, 12);
    user = await store.createUser({ name, email, passwordHash });
  }
  const date = todayInTimeZone(process.env.APP_TIME_ZONE || 'UTC');
  const existing = await store.listReadings(user.id, { date });
  for (const item of [
    { slot: 'Morning fasting', value: 102 },
    { slot: 'After breakfast', value: 138 },
    { slot: 'After lunch', value: 126 },
    { slot: 'After dinner', value: 145 },
  ]) {
    if (!existing.some((reading) => reading.slot === item.slot) && existing.length < 4) {
      await store.createReading(user.id, { ...item, date });
      existing.push(item);
    }
  }
  console.log(`Seed account ready: ${email}. Sample readings are synthetic.`);
} catch (error) {
  console.error('Could not seed database:', error.message);
  process.exitCode = 1;
} finally { await pool.end(); }
