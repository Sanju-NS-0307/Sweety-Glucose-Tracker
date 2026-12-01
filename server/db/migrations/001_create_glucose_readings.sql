CREATE TABLE IF NOT EXISTS glucose_readings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  glucose_mg_dl SMALLINT NOT NULL CHECK (glucose_mg_dl BETWEEN 20 AND 600),
  context TEXT NOT NULL DEFAULT 'other'
    CHECK (context IN ('fasting', 'before_meal', 'after_meal', 'bedtime', 'other')),
  notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  measured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS glucose_readings_measured_at_idx
  ON glucose_readings (measured_at DESC);

