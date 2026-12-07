import { pool } from './db.js';

export const migrate = async (): Promise<void> => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS monitors (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      name TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      interval_minutes INTEGER NOT NULL DEFAULT 5 CHECK (interval_minutes BETWEEN 1 AND 60),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS checks (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      monitor_id INTEGER NOT NULL REFERENCES monitors (id) ON DELETE CASCADE,
      is_up BOOLEAN NOT NULL,
      status_code INTEGER,
      response_time_ms INTEGER NOT NULL,
      error TEXT,
      checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS checks_monitor_id_checked_at_idx
    ON checks (monitor_id, checked_at DESC)
  `);

  console.log('Database is ready');
};