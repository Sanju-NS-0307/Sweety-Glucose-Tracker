function mapReading(row) {
  return row && {
    id: String(row.id),
    date: typeof row.date === 'string' ? row.date : row.date.toISOString().slice(0, 10),
    slot: row.slot,
    value: Number(row.value),
    createdAt: row.createdAt,
  };
}

export class PostgresStore {
  constructor(pool) { this.pool = pool; }
  async health() { await this.pool.query('SELECT 1'); }

  async createUser({ name, email, passwordHash }) {
    const { rows } = await this.pool.query(
      `INSERT INTO app_users(name,email,password_hash) VALUES($1,$2,$3)
       RETURNING id,name,email`, [name, email, passwordHash],
    );
    return { id: String(rows[0].id), name: rows[0].name, email: rows[0].email };
  }

  async findUserByEmail(email) {
    const { rows } = await this.pool.query(
      'SELECT id,name,email,password_hash AS "passwordHash" FROM app_users WHERE lower(email)=lower($1)', [email],
    );
    return rows[0] ? { ...rows[0], id: String(rows[0].id) } : null;
  }

  async findUserById(id) {
    const { rows } = await this.pool.query('SELECT id,name,email FROM app_users WHERE id=$1', [id]);
    return rows[0] ? { ...rows[0], id: String(rows[0].id) } : null;
  }

  async listReadings(userId, { date, from, to } = {}) {
    const filters = ['user_id=$1'];
    const values = [userId];
    if (date) { values.push(date); filters.push(`reading_date=$${values.length}`); }
    if (from) { values.push(from); filters.push(`reading_date >= $${values.length}`); }
    if (to) { values.push(to); filters.push(`reading_date < $${values.length}`); }
    const result = await this.pool.query(
      `SELECT id, reading_date::text AS date, slot, glucose_value AS value, created_at AS "createdAt"
       FROM glucose_readings WHERE ${filters.join(' AND ')}
       ORDER BY reading_date DESC, array_position(ARRAY['Morning (fasting)','After breakfast','After lunch','After dinner'], slot)`,
      values,
    );
    return result.rows.map(mapReading);
  }

  async getReading(userId, id) {
    const { rows } = await this.pool.query(
      `SELECT id, reading_date::text AS date, slot, glucose_value AS value, created_at AS "createdAt"
       FROM glucose_readings WHERE id=$1 AND user_id=$2`, [id, userId],
    );
    return mapReading(rows[0]);
  }

  async createReading(userId, reading) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM app_users WHERE id=$1 FOR UPDATE', [userId]);
      const count = await client.query(
        'SELECT count(*)::int AS count FROM glucose_readings WHERE user_id=$1 AND reading_date=$2',
        [userId, reading.date],
      );
      if (count.rows[0].count >= 4) throw Object.assign(new Error('You can add only 4 readings per day.'), { status: 409, code: 'DAILY_LIMIT' });
      const duplicate = await client.query(
        'SELECT 1 FROM glucose_readings WHERE user_id=$1 AND reading_date=$2 AND slot=$3',
        [userId, reading.date, reading.slot],
      );
      if (duplicate.rowCount) throw Object.assign(new Error(`You already have ${reading.slot.startsWith('After') ? 'an' : 'a'} ${reading.slot} reading for this date.`), { status: 409, code: 'DUPLICATE_SLOT' });
      const result = await client.query(
        `INSERT INTO glucose_readings(user_id,reading_date,slot,glucose_value)
         VALUES($1,$2,$3,$4)
         RETURNING id,reading_date::text AS date,slot,glucose_value AS value,created_at AS "createdAt"`,
        [userId, reading.date, reading.slot, reading.value],
      );
      await client.query('COMMIT');
      return mapReading(result.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }

  async updateReading(userId, id, reading) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM app_users WHERE id=$1 FOR UPDATE', [userId]);
      const currentResult = await client.query(
        'SELECT id,reading_date::text AS date,slot FROM glucose_readings WHERE id=$1 AND user_id=$2 FOR UPDATE', [id, userId],
      );
      if (!currentResult.rowCount) throw Object.assign(new Error('Reading not found.'), { status: 404 });
      const count = await client.query(
        'SELECT count(*)::int AS count FROM glucose_readings WHERE user_id=$1 AND reading_date=$2 AND id<>$3',
        [userId, reading.date, id],
      );
      if (count.rows[0].count >= 4) throw Object.assign(new Error('You can add only 4 readings per day.'), { status: 409, code: 'DAILY_LIMIT' });
      const duplicate = await client.query(
        'SELECT 1 FROM glucose_readings WHERE user_id=$1 AND reading_date=$2 AND slot=$3 AND id<>$4',
        [userId, reading.date, reading.slot, id],
      );
      if (duplicate.rowCount) throw Object.assign(new Error(`You already have ${reading.slot.startsWith('After') ? 'an' : 'a'} ${reading.slot} reading for this date.`), { status: 409, code: 'DUPLICATE_SLOT' });
      const result = await client.query(
        `UPDATE glucose_readings SET reading_date=$1,slot=$2,glucose_value=$3
         WHERE id=$4 AND user_id=$5
         RETURNING id,reading_date::text AS date,slot,glucose_value AS value,created_at AS "createdAt"`,
        [reading.date, reading.slot, reading.value, id, userId],
      );
      await client.query('COMMIT');
      return mapReading(result.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }

  async deleteReading(userId, id) {
    const result = await this.pool.query('DELETE FROM glucose_readings WHERE id=$1 AND user_id=$2 RETURNING id', [id, userId]);
    return result.rowCount > 0;
  }

  async getReport(userId, { from, to, date }) {
    const values = [userId];
    let where = 'user_id=$1';
    if (date) { values.push(date); where += ` AND reading_date=$${values.length}`; }
    else { values.push(from, to); where += ` AND reading_date >= $${values.length - 1} AND reading_date < $${values.length}`; }
    const result = await this.pool.query(
      `SELECT max(glucose_value)::int AS highest,min(glucose_value)::int AS lowest,
              round(avg(glucose_value),1)::float AS average,count(*)::int AS count
       FROM glucose_readings WHERE ${where}`,
      values,
    );
    const readings = date ? await this.listReadings(userId, { date }) : await this.listReadings(userId, { from, to });
    const stats = result.rows[0];
    return {
      highest: stats.highest === null ? null : Number(stats.highest),
      lowest: stats.lowest === null ? null : Number(stats.lowest),
      average: stats.average === null ? null : Number(stats.average),
      count: Number(stats.count), readings,
    };
  }
}

