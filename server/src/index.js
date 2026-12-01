import 'dotenv/config';
import { createApp } from './app.js';
import { pool, store } from './db.js';

const port = Number(process.env.PORT) || 4000;
const frontendOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const jwtSecret = process.env.JWT_SECRET;
const timeZone = process.env.APP_TIME_ZONE || 'UTC';
const secureCookies = process.env.NODE_ENV === 'production';

const app = createApp({ store, jwtSecret, frontendOrigin, timeZone, secureCookies });
const server = app.listen(port, () => console.log(`Sweety API listening on http://localhost:${port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => {
    await pool.end();
    process.exit(0);
  }));
}
