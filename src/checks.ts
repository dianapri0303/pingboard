import { pool } from './db.js';
import type { CheckResult } from './checker.js';

export interface Check {
  id: number;
  monitorId: number;
  isUp: boolean;
  statusCode: number | null;
  responseTimeMs: number;
  error: string | null;
  checkedAt: Date;
}

const CHECK_COLUMNS = `
  id,
  monitor_id AS "monitorId",
  is_up AS "isUp",
  status_code AS "statusCode",
  response_time_ms AS "responseTimeMs",
  error,
  checked_at AS "checkedAt"
`;

export const saveCheck = async (monitorId: number, result: CheckResult): Promise<Check> => {
  const response = await pool.query<Check>(
    `INSERT INTO checks (monitor_id, is_up, status_code, response_time_ms, error)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${CHECK_COLUMNS}`,
    [monitorId, result.isUp, result.statusCode, result.responseTimeMs, result.error],
  );
  return response.rows[0];
};

export const listChecks = async (monitorId: number, limit = 20): Promise<Check[]> => {
  const response = await pool.query<Check>(
    `SELECT ${CHECK_COLUMNS}
     FROM checks
     WHERE monitor_id = $1
     ORDER BY checked_at DESC
     LIMIT $2`,
    [monitorId, limit],
  );
  return response.rows;
};