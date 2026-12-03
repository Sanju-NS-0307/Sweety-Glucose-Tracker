export const PERMITTED_SLOTS = Object.freeze([
  'Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner',
]);

export function validateReading({ value, date, slot, readings = [], editingId = null, today }) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return 'Please enter a glucose value.';
  const numeric = Number(value);
  if (!Number.isInteger(numeric) || numeric < 40 || numeric > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }
  if (!date) return 'Please select a date.';
  if (today && date > today) return 'Date cannot be in the future.';
  if (!PERMITTED_SLOTS.includes(slot)) return 'Please select a valid time slot.';
  const forDate = readings.filter((reading) => reading.date === date && String(reading.id) !== String(editingId));
  if (forDate.length >= 4) return 'You can add only 4 readings per day.';
  if (forDate.some((reading) => reading.slot === slot)) return `You already have ${slot.startsWith('After') ? 'an' : 'a'} ${slot} reading for this date.`;
  return '';
}
