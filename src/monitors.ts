import { pool } from './db.js';
import type { CreateMonitorInput } from './validation.js';

export interface Monitor {
  id: number;
  name: string;
  url: string;
  intervalMinutes: number;
  createdAt: Date;
}

const MONITOR_COLUMNS = `
  id, name, url,
  interval_minutes AS "intervalMinutes",
  created_at AS "createdAt"
`;

export const listMonitors = async (): Promise<Monitor[]> => {
  const result = await pool.query<Monitor>(
    `SELECT ${MONITOR_COLUMNS} FROM monitors ORDER BY id`,
  );
  return result.rows;
};

export const getMonitor = async (id: number): Promise<Monitor | undefined> => {
  const result = await pool.query<Monitor>(
    `SELECT ${MONITOR_COLUMNS} FROM monitors WHERE id = $1`,
    [id],
  );
  return result.rows[0];
};

export const createMonitor = async (input: CreateMonitorInput): Promise<Monitor> => {
  const result = await pool.query<Monitor>(
    `INSERT INTO monitors (name, url, interval_minutes)
     VALUES ($1, $2, $3)
     RETURNING ${MONITOR_COLUMNS}`,
    [input.name, input.url, input.intervalMinutes],
  );
  return result.rows[0];
};

export const deleteMonitor = async (id: number): Promise<boolean> => {
  const result = await pool.query('DELETE FROM monitors WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
};

export const listDueMonitors = async (): Promise<Monitor[]> => {
  const result = await pool.query<Monitor>(
    `SELECT m.id, m.name, m.url,
            m.interval_minutes AS "intervalMinutes",
            m.created_at AS "createdAt"
     FROM monitors m
     LEFT JOIN checks c ON c.monitor_id = m.id
     GROUP BY m.id
     HAVING MAX(c.checked_at) IS NULL
        OR MAX(c.checked_at) <= NOW() - make_interval(mins => m.interval_minutes) + INTERVAL '30 seconds'
     ORDER BY m.id`,
  );
  return result.rows;
};