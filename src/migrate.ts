import { pool } from './db.js';

const CREATE_MONITORS_TABLE = `
  CREATE TABLE IF NOT EXISTS monitors (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL UNIQUE,
    interval_minutes INTEGER NOT NULL DEFAULT 5 CHECK (interval_minutes BETWEEN 1 AND 60),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
`;

export const migrate = async (): Promise<void> => {
  await pool.query(CREATE_MONITORS_TABLE);
  console.log('Database is ready');
};