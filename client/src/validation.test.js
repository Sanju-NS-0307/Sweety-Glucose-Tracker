import { describe, expect, it } from 'vitest';
import { PERMITTED_SLOTS, validateReading } from './validation.js';

const today = '2026-01-01';
const valid = { value: '105', date: '2025-12-31', slot: 'Morning (fasting)', today };

describe('frontend glucose validation', () => {
  it('requires a glucose value using the assignment copy', () => {
    expect(validateReading({ ...valid, value: '' })).toBe('Please enter a glucose value.');
  });

  it('enforces the inclusive 40–600 range and whole values', () => {
    for (const value of ['39', '601', '40.5']) {
      expect(validateReading({ ...valid, value })).toBe('Value must be between 40 and 600 mg/dl.');
    }
    expect(validateReading({ ...valid, value: '40' })).toBe('');
    expect(validateReading({ ...valid, value: '600' })).toBe('');
  });

  it('rejects a future date with the assignment copy', () => {
    expect(validateReading({ ...valid, date: '2026-01-02' })).toBe('Date cannot be in the future.');
  });

  it('allows only the four specified time slots', () => {
    expect(PERMITTED_SLOTS).toEqual(['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']);
    expect(validateReading({ ...valid, slot: 'Bedtime' })).toBe('Please select a valid time slot.');
  });

  it('reports the exact duplicate-slot message', () => {
    const readings = [{ id: '1', date: valid.date, slot: 'After lunch', value: 123 }];
    expect(validateReading({ ...valid, slot: 'After lunch', readings })).toBe('You already have an After lunch reading for this date.');
    const morningReading = [{ id: '2', date: valid.date, slot: 'Morning (fasting)', value: 95 }];
    expect(validateReading({ ...valid, readings: morningReading })).toBe('You already have a Morning (fasting) reading for this date.');
  });

  it('checks the four-reading cap before duplicate slots and excludes the edited row', () => {
    const readings = PERMITTED_SLOTS.map((slot, index) => ({ id: String(index + 1), date: valid.date, slot, value: 100 }));
    expect(validateReading({ ...valid, slot: 'Morning (fasting)', readings })).toBe('You can add only 4 readings per day.');
    expect(validateReading({ ...valid, slot: 'Morning (fasting)', readings, editingId: '1' })).toBe('');
  });
});
