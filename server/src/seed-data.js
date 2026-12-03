import bcrypt from 'bcryptjs';
import { todayInTimeZone } from './dates.js';

export async function seedData(store, {
  name,
  email,
  password,
  timeZone = 'UTC',
  today = todayInTimeZone(timeZone),
}) {
  const normalizedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedName || !normalizedEmail || typeof password !== 'string'
    || Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Set SEED_NAME, SEED_EMAIL, and an 8–72 byte SEED_PASSWORD before running the seed command.');
  }
  let user = await store.findUserByEmail(normalizedEmail);
  if (!user) {
    const passwordHash = await bcrypt.hash(password, 12);
    user = await store.createUser({ name: normalizedName, email: normalizedEmail, passwordHash });
  }
  const existing = await store.listReadings(user.id, { date: today });
  for (const item of [
    { slot: 'Morning (fasting)', value: 102 },
    { slot: 'After breakfast', value: 138 },
    { slot: 'After lunch', value: 126 },
    { slot: 'After dinner', value: 145 },
  ]) {
    if (!existing.some((reading) => reading.slot === item.slot) && existing.length < 4) {
      await store.createReading(user.id, { ...item, date: today });
      existing.push(item);
    }
  }
  return { email: normalizedEmail, userId: user.id, date: today };
}
