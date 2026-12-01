import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();
const contexts = new Set(['fasting', 'before_meal', 'after_meal', 'bedtime', 'other']);

router.get('/', async (request, response, next) => {
  try {
    const limit = Math.min(Math.max(Number(request.query.limit) || 50, 1), 200);
    const result = await pool.query(
      `SELECT id, glucose_mg_dl AS value, context, notes, measured_at AS "measuredAt", created_at AS "createdAt"
       FROM glucose_readings ORDER BY measured_at DESC LIMIT $1`, [limit],
    );
    response.json({ readings: result.rows });
  } catch (error) { next(error); }
});

router.post('/', async (request, response, next) => {
  try {
    const { value, context = 'other', notes = '', measuredAt } = request.body;
    const glucose = Number(value);
    if (!Number.isInteger(glucose) || glucose < 20 || glucose > 600) {
      return response.status(400).json({ error: 'Enter a whole number between 20 and 600 mg/dL.' });
    }
    if (!contexts.has(context)) return response.status(400).json({ error: 'Choose a valid reading context.' });
    if (typeof notes !== 'string' || notes.length > 500) {
      return response.status(400).json({ error: 'Notes must be 500 characters or fewer.' });
    }
    const timestamp = measuredAt ? new Date(measuredAt) : new Date();
    if (Number.isNaN(timestamp.getTime())) return response.status(400).json({ error: 'Enter a valid date and time.' });
    const result = await pool.query(
      `INSERT INTO glucose_readings (glucose_mg_dl, context, notes, measured_at)
       VALUES ($1, $2, $3, $4)
       RETURNING id, glucose_mg_dl AS value, context, notes, measured_at AS "measuredAt", created_at AS "createdAt"`,
      [glucose, context, notes.trim(), timestamp.toISOString()],
    );
    response.status(201).json({ reading: result.rows[0] });
  } catch (error) { next(error); }
});

router.delete('/:id', async (request, response, next) => {
  try {
    const result = await pool.query('DELETE FROM glucose_readings WHERE id = $1 RETURNING id', [request.params.id]);
    if (!result.rowCount) return response.status(404).json({ error: 'That reading could not be found.' });
    response.status(204).end();
  } catch (error) { next(error); }
});

export default router;

