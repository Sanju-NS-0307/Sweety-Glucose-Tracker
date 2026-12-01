import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import pg from 'pg';
import request from 'supertest';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { createApp } from '../src/app.js';
import { runMigrations } from '../src/migration-runner.js';
import { PostgresStore } from '../src/store.js';
import { seedData } from '../src/seed-data.js';
import bcrypt from 'bcryptjs';

const slots = ['Morning fasting', 'After breakfast', 'After lunch', 'After dinner'];

async function freePort() {
  const probe = createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
  return port;
}

test('PostgreSQL migrations, constraints, CRUD, ownership, concurrent limits, and reports work in an embedded PostgreSQL engine', async () => {
  const database = await PGlite.create();
  const initialMigration = await readFile(new URL('../db/migrations/001_create_glucose_readings.sql', import.meta.url), 'utf8');
  await database.exec(initialMigration);
  await database.query(
    `INSERT INTO glucose_readings (glucose_mg_dl, context, measured_at)
     VALUES (101, 'fasting', '2025-11-30T08:00:00Z')`,
  );

  const socketServer = new PGLiteSocketServer({ db: database, port: await freePort(), host: '127.0.0.1', maxConnections: 8 });
  await socketServer.start();
  const pool = new pg.Pool({ connectionString: `postgresql://postgres:postgres@${socketServer.getServerConn()}`, max: 8 });
  try {
    await runMigrations(pool);
    await runMigrations(pool);
    const migrations = await pool.query('SELECT name FROM schema_migrations ORDER BY name');
    assert.deepEqual(migrations.rows.map((row) => row.name), ['001_create_glucose_readings.sql', '002_users_and_daily_slots.sql']);
    const archived = await pool.query('SELECT glucose_mg_dl FROM legacy_glucose_readings');
    assert.equal(archived.rows[0].glucose_mg_dl, 101, 'migration retains old unauthenticated rows in an archive');

    const todayProvider = () => '2026-01-01';
    const app = createApp({
      store: new PostgresStore(pool),
      jwtSecret: 'embedded-postgres-integration-test-secret',
      frontendOrigin: 'http://localhost:5173',
      timeZone: 'UTC',
      todayProvider,
    });
    const owner = request.agent(app);
    const other = request.agent(app);
    const ownerSignup = await owner.post('/api/auth/register').send({ name: 'Owner', email: 'owner@postgres.test', password: 'password123' });
    const otherSignup = await other.post('/api/auth/register').send({ name: 'Other', email: 'other@postgres.test', password: 'password123' });
    assert.equal(ownerSignup.status, 201);
    assert.equal(otherSignup.status, 201);
    const ownerId = ownerSignup.body.user.id;

    const seeded = await seedData(new PostgresStore(pool), {
      name: 'Synthetic Demo', email: 'demo@postgres.test', password: 'seed-password-123', today: '2025-11-30',
    });
    await seedData(new PostgresStore(pool), {
      name: 'Synthetic Demo', email: 'demo@postgres.test', password: 'different-password-456', today: '2025-11-30',
    });
    const seededUser = await pool.query('SELECT id,password_hash FROM app_users WHERE id=$1', [seeded.userId]);
    assert.equal(await bcrypt.compare('seed-password-123', seededUser.rows[0].password_hash), true, 'rerunning seed does not replace the account password');
    const seededReadings = await new PostgresStore(pool).listReadings(seeded.userId, { date: '2025-11-30' });
    assert.deepEqual(seededReadings.map((reading) => reading.slot), slots);

    const dailyValues = [40, 100, 160, 600];
    const created = [];
    for (let index = 0; index < slots.length; index += 1) {
      const response = await owner.post('/api/readings').send({ date: '2025-12-31', slot: slots[index], value: dailyValues[index] });
      assert.equal(response.status, 201, response.body.error);
      created.push(response.body.reading);
    }
    const editAtCapacity = await owner.put(`/api/readings/${created[0].id}`).send({ date: '2025-12-31', slot: slots[0], value: 41 });
    assert.equal(editAtCapacity.status, 200, editAtCapacity.body.error);
    assert.equal((await other.get('/api/readings')).body.readings.length, 0);
    assert.equal((await other.get(`/api/readings/${created[0].id}`)).status, 404);

    const fifth = await owner.post('/api/readings').send({ date: '2025-12-31', slot: slots[0], value: 120 });
    assert.equal(fifth.status, 409);
    assert.equal(fifth.body.error, 'You can add only 4 readings per day.');
    const daily = await owner.get('/api/reports/daily?date=2025-12-31');
    assert.deepEqual([daily.body.highest, daily.body.lowest, daily.body.average, daily.body.count], [600, 41, 225.3, 4]);
    assert.deepEqual(daily.body.readings.map((reading) => reading.slot), slots);
    const mtd = await owner.get('/api/reports/month-to-date');
    assert.deepEqual([mtd.body.from, mtd.body.to, mtd.body.count], ['2026-01-01', '2026-01-01', 0]);
    const previous = await owner.get('/api/reports/previous-month');
    assert.deepEqual([previous.body.from, previous.body.to, previous.body.highest, previous.body.lowest, previous.body.average, previous.body.count], ['2025-12-01', '2025-12-31', 600, 41, 225.3, 4]);

    const parallel = await Promise.all(slots.concat(slots.slice(0, 2)).map((slot) => owner.post('/api/readings').send({ date: '2025-12-27', slot, value: 120 })));
    assert.equal(parallel.filter((response) => response.status === 201).length, 4);
    assert.equal(parallel.filter((response) => response.body.error === 'You can add only 4 readings per day.').length, 2);
    const countAfterParallel = await pool.query('SELECT count(*)::int AS count FROM glucose_readings WHERE user_id=$1 AND reading_date=$2', [ownerId, '2025-12-27']);
    assert.equal(countAfterParallel.rows[0].count, 4);

    await pool.query('INSERT INTO glucose_readings(user_id,reading_date,slot,glucose_value) VALUES($1,$2,$3,$4)', [ownerId, '2025-12-30', slots[0], 120]);
    await assert.rejects(
      pool.query('INSERT INTO glucose_readings(user_id,reading_date,slot,glucose_value) VALUES($1,$2,$3,$4)', [ownerId, '2025-12-30', slots[0], 121]),
      (error) => error.code === '23505' && error.constraint === 'glucose_readings_user_date_slot_unique',
    );
    await assert.rejects(
      pool.query('INSERT INTO glucose_readings(user_id,reading_date,slot,glucose_value) VALUES($1,$2,$3,$4)', [ownerId, '2025-12-29', slots[0], 601]),
      (error) => error.code === '23514',
    );

    for (const [index, slot] of slots.entries()) {
      await pool.query('INSERT INTO glucose_readings(user_id,reading_date,slot,glucose_value) VALUES($1,$2,$3,$4)', [ownerId, '2025-12-28', slot, 100 + index]);
    }
    await assert.rejects(
      pool.query('INSERT INTO glucose_readings(user_id,reading_date,slot,glucose_value) VALUES($1,$2,$3,$4)', [ownerId, '2025-12-28', slots[0], 150]),
      (error) => error.code === '23514' && error.constraint === 'glucose_readings_daily_limit',
    );
  } finally {
    await pool.end();
    await socketServer.stop();
    await database.close();
  }
});
