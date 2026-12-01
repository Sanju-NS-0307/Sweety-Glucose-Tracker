-- Keep the original unauthenticated table as an archive if it contains data.
-- Those rows cannot safely be assigned to a new account without user consent.
DO $$
BEGIN
  IF to_regclass('public.legacy_glucose_readings') IS NULL
     AND to_regclass('public.glucose_readings') IS NOT NULL THEN
    ALTER TABLE public.glucose_readings RENAME TO legacy_glucose_readings;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS app_users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  email VARCHAR(254) NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS app_users_email_lower_unique
  ON app_users (lower(email));

CREATE TABLE IF NOT EXISTS glucose_readings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('Morning fasting', 'After breakfast', 'After lunch', 'After dinner')),
  glucose_value SMALLINT NOT NULL CHECK (glucose_value BETWEEN 40 AND 600),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT glucose_readings_user_date_slot_unique UNIQUE (user_id, reading_date, slot)
);

CREATE INDEX IF NOT EXISTS glucose_readings_user_date_idx
  ON glucose_readings (user_id, reading_date DESC);

-- Serialize changes by locking the owning user row. This works for API
-- transactions and direct SQL writes, so concurrent inserts cannot exceed 4/day.
CREATE OR REPLACE FUNCTION enforce_four_readings_per_user_day()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  existing_count INTEGER;
BEGIN
  PERFORM id FROM app_users WHERE id = NEW.user_id FOR UPDATE;
  SELECT count(*) INTO existing_count
    FROM glucose_readings
    WHERE user_id = NEW.user_id
      AND reading_date = NEW.reading_date
      AND id <> COALESCE(NEW.id, 0);
  IF existing_count >= 4 THEN
    RAISE EXCEPTION 'You can add only 4 readings per day.'
      USING ERRCODE = '23514', CONSTRAINT = 'glucose_readings_daily_limit';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS glucose_readings_daily_limit_trigger ON glucose_readings;
CREATE TRIGGER glucose_readings_daily_limit_trigger
  BEFORE INSERT OR UPDATE OF user_id, reading_date ON glucose_readings
  FOR EACH ROW EXECUTE FUNCTION enforce_four_readings_per_user_day();

