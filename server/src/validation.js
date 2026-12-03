import { isCalendarDate, todayInTimeZone } from './dates.js';

export const PERMITTED_SLOTS = Object.freeze([
  'Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner',
]);

export function validateReadingInput(body, { timeZone = 'UTC', today = todayInTimeZone(timeZone) } = {}) {
  const rawValue = body?.value;
  if (rawValue === undefined || rawValue === null || (typeof rawValue === 'string' && rawValue.trim() === '')) {
    return { error: 'Please enter a glucose value.' };
  }
  const value = Number(rawValue);
  if (!Number.isInteger(value) || value < 40 || value > 600) {
    return { error: 'Value must be between 40 and 600 mg/dl.' };
  }
  const date = body?.date;
  if (!isCalendarDate(date)) return { error: 'Please enter a valid date.' };
  if (date > today) return { error: 'Date cannot be in the future.' };
  if (!PERMITTED_SLOTS.includes(body?.slot)) return { error: 'Please select a valid time slot.' };
  return { value, date, slot: body.slot };
}
