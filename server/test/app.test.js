import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { isCalendarDate, monthBounds, todayInTimeZone } from '../src/dates.js';
import { validateReadingInput } from '../src/validation.js';
import { MemoryStore } from '../test-support/memory-store.js';

const FIXED_TODAY = '2026-01-01';
let store;
let app;

function makeAgent() { return request.agent(app); }
async function register(agent, email = 'sweety@example.com', name = 'Sweety') {
  return agent.post('/api/auth/register').send({ name, email, password: 'password123' });
}
async function login(agent, email = 'sweety@example.com') {
  return agent.post('/api/auth/login').send({ email, password: 'password123' });
}
async function reading(agent, slot, date = '2025-12-31', value = 120) {
  return agent.post('/api/readings').send({ slot, date, value });
}

beforeEach(() => {
  store = new MemoryStore();
  app = createApp({
    store,
    jwtSecret: 'test-only-secret-that-is-longer-than-thirty-two-bytes',
    frontendOrigin: 'http://localhost:5173',
    timeZone: 'UTC',
    todayProvider: () => FIXED_TODAY,
  });
});

test('registration stores a bcrypt hash, starts a secure HttpOnly session, and rejects duplicate email', async () => {
  const agent = makeAgent();
  const response = await register(agent);
  assert.equal(response.status, 201);
  assert.equal(response.body.user.name, 'Sweety');
  const storedUser = store.users.get(response.body.user.id);
  assert.match(storedUser.passwordHash, /^\$2[aby]\$/);
  assert.equal(await bcrypt.compare('password123', storedUser.passwordHash), true);
  const cookie = response.headers['set-cookie'][0];
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  const duplicate = await register(makeAgent(), 'SWEETY@example.com');
  assert.equal(duplicate.status, 409);
});

test('login accepts the correct password, rejects an incorrect password, and logout clears the session', async () => {
  const owner = makeAgent();
  await register(owner);
  const signedIn = makeAgent();
  assert.equal((await login(signedIn)).status, 200);
  const invalid = await makeAgent().post('/api/auth/login').send({ email: 'sweety@example.com', password: 'incorrect' });
  assert.equal(invalid.status, 401);
  assert.equal((await signedIn.post('/api/auth/logout')).status, 204);
  assert.equal((await signedIn.get('/api/readings')).status, 401);
});

test('reading and report endpoints reject unauthenticated requests', async () => {
  for (const endpoint of ['/api/readings', '/api/reports/daily', '/api/reports/month-to-date', '/api/reports/previous-month']) {
    assert.equal((await request(app).get(endpoint)).status, 401);
  }
  assert.equal((await request(app).post('/api/readings').send({})).status, 401);
});

test('health endpoint responds and browser write origins are restricted', async () => {
  assert.deepEqual((await request(app).get('/api/health')).body, { status: 'ok', database: 'connected' });
  const crossOrigin = await request(app).post('/api/auth/register')
    .set('Origin', 'https://untrusted.example')
    .send({ name: 'Intruder', email: 'intruder@example.com', password: 'password123' });
  assert.equal(crossOrigin.status, 403);
});

test('users cannot list, read, edit, or delete another user’s readings', async () => {
  const owner = makeAgent();
  const stranger = makeAgent();
  await register(owner, 'owner@example.com', 'Owner');
  await register(stranger, 'stranger@example.com', 'Stranger');
  const created = await reading(owner, 'After lunch');
  const id = created.body.reading.id;
  assert.equal((await stranger.get('/api/readings')).body.readings.length, 0);
  assert.equal((await stranger.get(`/api/readings/${id}`)).status, 404);
  assert.equal((await stranger.put(`/api/readings/${id}`).send({ date: '2025-12-31', slot: 'After lunch', value: 130 })).status, 404);
  assert.equal((await stranger.delete(`/api/readings/${id}`)).status, 404);
  assert.equal((await owner.get(`/api/readings/${id}`)).body.reading.value, 120);
});

test('complete reading CRUD persists date, slot, and value', async () => {
  const agent = makeAgent();
  await register(agent);
  const created = await reading(agent, 'Morning (fasting)', '2025-12-31', 90);
  assert.equal(created.status, 201);
  const id = created.body.reading.id;
  assert.deepEqual(((readingValue) => ({ date: readingValue.date, slot: readingValue.slot, value: readingValue.value }))(created.body.reading), { date: '2025-12-31', slot: 'Morning (fasting)', value: 90 });
  assert.equal((await agent.get(`/api/readings/${id}`)).status, 200);
  const list = await agent.get('/api/readings');
  assert.equal(list.body.readings.length, 1);
  const edited = await agent.put(`/api/readings/${id}`).send({ date: '2025-12-31', slot: 'Morning (fasting)', value: 115 });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.reading.value, 115);
  assert.equal((await agent.delete(`/api/readings/${id}`)).status, 204);
  assert.equal((await agent.get('/api/readings')).body.readings.length, 0);
});

test('missing glucose value returns the exact required message', async () => {
  const agent = makeAgent(); await register(agent);
  const result = await agent.post('/api/readings').send({ date: '2025-12-31', slot: 'Morning (fasting)' });
  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'Please enter a glucose value.');
});

test('glucose values outside 40–600 return the exact required message', async () => {
  const agent = makeAgent(); await register(agent);
  for (const value of [39, 601, 40.5]) {
    const result = await reading(agent, 'Morning (fasting)', '2025-12-31', value);
    assert.equal(result.body.error, 'Value must be between 40 and 600 mg/dl.');
  }
  assert.equal((await reading(agent, 'Morning (fasting)', '2025-12-31', 40)).status, 201);
  assert.equal((await reading(agent, 'After breakfast', '2025-12-31', 600)).status, 201);
});

test('future reading dates return the exact required message and invalid calendar dates are rejected', async () => {
  const agent = makeAgent(); await register(agent);
  const result = await reading(agent, 'Morning (fasting)', '2026-01-02');
  assert.equal(result.body.error, 'Date cannot be in the future.');
  assert.equal((await reading(agent, 'Morning (fasting)', '2025-02-30')).body.error, 'Please enter a valid date.');
});

test('a duplicate slot is rejected with the exact required message', async () => {
  const agent = makeAgent(); await register(agent);
  await reading(agent, 'After lunch');
  const duplicate = await reading(agent, 'After lunch');
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error, 'You already have an After lunch reading for this date.');

  await reading(agent, 'Morning (fasting)');
  const duplicateMorning = await reading(agent, 'Morning (fasting)');
  assert.equal(duplicateMorning.status, 409);
  assert.equal(duplicateMorning.body.error, 'You already have a Morning (fasting) reading for this date.');
});

test('the four-reading daily cap is safe for concurrent requests', async () => {
  const agent = makeAgent(); await register(agent);
  const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner', 'Morning (fasting)', 'After breakfast'];
  const outcomes = await Promise.all(slots.map((slot) => reading(agent, slot)));
  assert.equal(outcomes.filter((result) => result.status === 201).length, 4);
  assert.equal(outcomes.filter((result) => result.body.error === 'You can add only 4 readings per day.').length, 2);
  assert.equal((await agent.get('/api/readings')).body.readings.length, 4);
});

test('editing a reading does not count that reading against the daily limit', async () => {
  const agent = makeAgent(); await register(agent);
  const created = [];
  for (const slot of ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']) {
    created.push((await reading(agent, slot)).body.reading);
  }
  const update = await agent.put(`/api/readings/${created[0].id}`).send({ date: created[0].date, slot: created[0].slot, value: 123 });
  assert.equal(update.status, 200);
  assert.equal(update.body.reading.value, 123);
  assert.equal((await agent.get('/api/readings')).body.readings.length, 4);
});

test('daily, month-to-date, and previous-month reports calculate stats and slot listings', async () => {
  const agent = makeAgent(); await register(agent);
  for (const [slot, date, value] of [
    ['Morning (fasting)', '2025-12-31', 40], ['After breakfast', '2025-12-31', 100],
    ['After lunch', '2025-12-31', 160], ['After dinner', '2025-12-31', 600],
    ['Morning (fasting)', '2026-01-01', 200],
  ]) assert.equal((await reading(agent, slot, date, value)).status, 201);
  const daily = await agent.get('/api/reports/daily?date=2025-12-31');
  assert.deepEqual([daily.body.highest, daily.body.lowest, daily.body.average, daily.body.count], [600, 40, 225, 4]);
  assert.equal(daily.body.readings[2].slot, 'After lunch');
  const mtd = await agent.get('/api/reports/month-to-date');
  assert.deepEqual([mtd.body.from, mtd.body.to, mtd.body.highest, mtd.body.lowest, mtd.body.average, mtd.body.count], ['2026-01-01', '2026-01-01', 200, 200, 200, 1]);
  const previous = await agent.get('/api/reports/previous-month');
  assert.deepEqual([previous.body.from, previous.body.to, previous.body.highest, previous.body.lowest, previous.body.average, previous.body.count], ['2025-12-01', '2025-12-31', 600, 40, 225, 4]);
});

test('empty report periods have null stats, zero count, and a friendly empty list', async () => {
  const agent = makeAgent(); await register(agent);
  const daily = await agent.get('/api/reports/daily?date=2025-12-31');
  assert.deepEqual([daily.body.highest, daily.body.lowest, daily.body.average, daily.body.count, daily.body.readings.length], [null, null, null, 0, 0]);
  const month = await agent.get('/api/reports/month-to-date');
  assert.equal(month.body.count, 0);
  assert.deepEqual(month.body.readings, []);
});

test('calendar helpers handle month-end, year boundaries, timezone, and leap-day validation', () => {
  assert.deepEqual(monthBounds('2026-01-01'), { currentStart: '2026-01-01', previousStart: '2025-12-01' });
  assert.deepEqual(monthBounds('2024-03-31'), { currentStart: '2024-03-01', previousStart: '2024-02-01' });
  assert.equal(todayInTimeZone('Asia/Kolkata', new Date('2025-12-31T20:00:00Z')), '2026-01-01');
  assert.equal(isCalendarDate('2024-02-29'), true);
  assert.equal(isCalendarDate('2025-02-29'), false);
});

test('migration declares user/date/slot uniqueness, value range, and a database-side daily guard', async () => {
  const sql = await fs.readFile(new URL('../db/migrations/002_users_and_daily_slots.sql', import.meta.url), 'utf8');
  assert.match(sql, /UNIQUE \(user_id, reading_date, slot\)/);
  assert.match(sql, /glucose_value BETWEEN 40 AND 600/);
  assert.match(sql, /PERFORM id FROM app_users WHERE id = NEW\.user_id FOR UPDATE/);
  assert.match(sql, /existing_count >= 4/);
});

test('server validation uses every required copy string and exact four-slot allowlist', () => {
  assert.deepEqual(validateReadingInput({ value: 100, date: '2025-12-31', slot: 'Dinner' }, { today: FIXED_TODAY }), { error: 'Please select a valid time slot.' });
  assert.deepEqual(validateReadingInput({ value: '', date: '2025-12-31', slot: 'Morning (fasting)' }, { today: FIXED_TODAY }), { error: 'Please enter a glucose value.' });
});
