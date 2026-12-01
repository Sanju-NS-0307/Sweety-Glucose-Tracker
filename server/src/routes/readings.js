import { Router } from 'express';
import { isCalendarDate, todayInTimeZone } from '../dates.js';
import { validateReadingInput } from '../validation.js';

export function createReadingsRouter({ store, timeZone, todayProvider = () => todayInTimeZone(timeZone) }) {
  const router = Router();

  router.get('/', async (request, response, next) => {
    try {
      const readings = await store.listReadings(request.user.id);
      response.json({ readings });
    } catch (error) { next(error); }
  });

  router.post('/', async (request, response, next) => {
    try {
      const result = validateReadingInput(request.body, { timeZone, today: todayProvider() });
      if (result.error) return response.status(400).json({ error: result.error });
      const reading = await store.createReading(request.user.id, result);
      response.status(201).json({ reading });
    } catch (error) { next(error); }
  });

  router.get('/:id', async (request, response, next) => {
    try {
      if (!/^\d+$/.test(request.params.id)) return response.status(404).json({ error: 'Reading not found.' });
      const reading = await store.getReading(request.user.id, request.params.id);
      if (!reading) return response.status(404).json({ error: 'Reading not found.' });
      response.json({ reading });
    } catch (error) { next(error); }
  });

  router.put('/:id', async (request, response, next) => {
    try {
      if (!/^\d+$/.test(request.params.id)) return response.status(404).json({ error: 'Reading not found.' });
      const result = validateReadingInput(request.body, { timeZone, today: todayProvider() });
      if (result.error) return response.status(400).json({ error: result.error });
      const reading = await store.updateReading(request.user.id, request.params.id, result);
      response.json({ reading });
    } catch (error) { next(error); }
  });

  router.delete('/:id', async (request, response, next) => {
    try {
      if (!/^\d+$/.test(request.params.id)) return response.status(404).json({ error: 'Reading not found.' });
      const deleted = await store.deleteReading(request.user.id, request.params.id);
      if (!deleted) return response.status(404).json({ error: 'Reading not found.' });
      response.status(204).end();
    } catch (error) { next(error); }
  });
  return router;
}

function nextDay(value) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function createReportsRouter({ store, timeZone, todayProvider = () => todayInTimeZone(timeZone) }) {
  const router = Router();
  router.get('/daily', async (request, response, next) => {
    try {
      const date = request.query.date || todayProvider();
      if (!isCalendarDate(date)) return response.status(400).json({ error: 'Please enter a valid date.' });
      const report = await store.getReport(request.user.id, { date });
      response.json({ type: 'daily', date, ...report });
    } catch (error) { next(error); }
  });

  router.get('/month-to-date', async (request, response, next) => {
    try {
      const today = todayProvider();
      const start = `${today.slice(0, 7)}-01`;
      const report = await store.getReport(request.user.id, { from: start, to: nextDay(today) });
      response.json({ type: 'month-to-date', from: start, to: today, ...report });
    } catch (error) { next(error); }
  });

  router.get('/previous-month', async (request, response, next) => {
    try {
      const today = todayProvider();
      const year = Number(today.slice(0, 4));
      const month = Number(today.slice(5, 7));
      const previous = new Date(Date.UTC(year, month - 2, 1));
      const from = `${previous.getUTCFullYear()}-${String(previous.getUTCMonth() + 1).padStart(2, '0')}-01`;
      const to = `${today.slice(0, 7)}-01`;
      const report = await store.getReport(request.user.id, { from, to });
      const lastDay = new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10);
      response.json({ type: 'previous-month', from, to: lastDay, ...report });
    } catch (error) { next(error); }
  });
  return router;
}
