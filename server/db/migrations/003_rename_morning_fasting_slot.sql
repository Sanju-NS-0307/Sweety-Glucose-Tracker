-- Preserve existing readings while adopting the assignment's display label.
ALTER TABLE glucose_readings
  DROP CONSTRAINT IF EXISTS glucose_readings_slot_check;

UPDATE glucose_readings
SET slot = 'Morning (fasting)'
WHERE slot = 'Morning fasting';

ALTER TABLE glucose_readings
  ADD CONSTRAINT glucose_readings_slot_check
  CHECK (slot IN ('Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'));
