import { pool } from './db.js';

export interface Monitor {
  id: number;
  name: string;
  url: string;
  intervalMinutes: number;
  createdAt: Date;
}

export const listMonitors = async (): Promise<Monitor[]> => {
  const result = await pool.query<Monitor>(
    `SELECT id, name, url,
            interval_minutes AS "intervalMinutes",
            created_at AS "createdAt"
     FROM monitors
     ORDER BY id`,
  );
  return result.rows;
};