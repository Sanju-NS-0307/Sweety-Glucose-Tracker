const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'];

export class MemoryStore {
  users = new Map();
  readings = [];
  nextUserId = 1;
  nextReadingId = 1;
  locks = new Map();

  async createUser({ name, email, passwordHash }) {
    if ([...this.users.values()].some((user) => user.email === email)) {
      throw Object.assign(new Error('Duplicate email'), { code: '23505', constraint: 'app_users_email_lower_unique' });
    }
    const user = { id: String(this.nextUserId++), name, email, passwordHash };
    this.users.set(user.id, user);
    return { id: user.id, name, email };
  }
  async findUserByEmail(email) { return [...this.users.values()].find((user) => user.email === email) ?? null; }
  async findUserById(id) {
    const user = this.users.get(String(id));
    return user ? { id: user.id, name: user.name, email: user.email } : null;
  }
  async health() {}

  async withUserLock(userId, work) {
    const key = String(userId);
    const previous = this.locks.get(key) ?? Promise.resolve();
    let unlock;
    const current = new Promise((resolve) => { unlock = resolve; });
    this.locks.set(key, current);
    await previous;
    try { return await work(); }
    finally {
      unlock();
      if (this.locks.get(key) === current) this.locks.delete(key);
    }
  }

  sort(rows) {
    return rows.sort((a, b) => b.date.localeCompare(a.date) || slots.indexOf(a.slot) - slots.indexOf(b.slot));
  }
  async listReadings(userId, { date, from, to } = {}) {
    const rows = this.readings.filter((reading) => reading.userId === String(userId)
      && (!date || reading.date === date)
      && (!from || reading.date >= from)
      && (!to || reading.date < to));
    return this.sort(rows.map(({ userId: _userId, ...reading }) => ({ ...reading })));
  }
  async getReading(userId, id) {
    const reading = this.readings.find((item) => item.userId === String(userId) && item.id === String(id));
    if (!reading) return null;
    const { userId: _userId, ...publicReading } = reading;
    return { ...publicReading };
  }
  async createReading(userId, input) {
    return this.withUserLock(userId, async () => {
      const daily = this.readings.filter((item) => item.userId === String(userId) && item.date === input.date);
      if (daily.length >= 4) throw Object.assign(new Error('You can add only 4 readings per day.'), { status: 409 });
      if (daily.some((item) => item.slot === input.slot)) throw Object.assign(new Error(`You already have ${input.slot.startsWith('After') ? 'an' : 'a'} ${input.slot} reading for this date.`), { status: 409 });
      const reading = { id: String(this.nextReadingId++), userId: String(userId), ...input, createdAt: new Date().toISOString() };
      this.readings.push(reading);
      const { userId: _userId, ...publicReading } = reading;
      return { ...publicReading };
    });
  }
  async updateReading(userId, id, input) {
    return this.withUserLock(userId, async () => {
      const index = this.readings.findIndex((item) => item.userId === String(userId) && item.id === String(id));
      if (index === -1) throw Object.assign(new Error('Reading not found.'), { status: 404 });
      const otherDayRows = this.readings.filter((item) => item.userId === String(userId) && item.date === input.date && item.id !== String(id));
      if (otherDayRows.length >= 4) throw Object.assign(new Error('You can add only 4 readings per day.'), { status: 409 });
      if (otherDayRows.some((item) => item.slot === input.slot)) throw Object.assign(new Error(`You already have ${input.slot.startsWith('After') ? 'an' : 'a'} ${input.slot} reading for this date.`), { status: 409 });
      this.readings[index] = { ...this.readings[index], ...input };
      const { userId: _userId, ...publicReading } = this.readings[index];
      return { ...publicReading };
    });
  }
  async deleteReading(userId, id) {
    const index = this.readings.findIndex((item) => item.userId === String(userId) && item.id === String(id));
    if (index < 0) return false;
    this.readings.splice(index, 1);
    return true;
  }
  async getReport(userId, { date, from, to }) {
    const readings = await this.listReadings(userId, { date, from, to });
    const values = readings.map((reading) => reading.value);
    const count = values.length;
    return {
      highest: count ? Math.max(...values) : null,
      lowest: count ? Math.min(...values) : null,
      average: count ? Math.round(values.reduce((sum, value) => sum + value, 0) / count * 10) / 10 : null,
      count,
      readings,
    };
  }
}
