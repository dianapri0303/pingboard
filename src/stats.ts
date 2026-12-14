import { pool } from './db.js';

export interface MonitorStats {
  monitorId: number;
  periodHours: number;
  currentStatus: 'up' | 'down' | 'unknown';
  lastCheckedAt: Date | null;
  totalChecks: number;
  upChecks: number;
  uptimePercent: number | null;
  avgResponseTimeMs: number | null;
  p95ResponseTimeMs: number | null;
}

interface StatsRow {
  totalChecks: number;
  upChecks: number;
  uptimePercent: number | null;
  avgResponseTimeMs: number | null;
  p95ResponseTimeMs: number | null;
}

interface LastCheckRow {
  isUp: boolean;
  checkedAt: Date;
}

export const getMonitorStats = async (
  monitorId: number,
  periodHours: number,
): Promise<MonitorStats> => {
  const statsResult = await pool.query<StatsRow>(
    `SELECT
       COUNT(*)::int AS "totalChecks",
       COUNT(*) FILTER (WHERE is_up)::int AS "upChecks",
       ROUND(100.0 * COUNT(*) FILTER (WHERE is_up) / NULLIF(COUNT(*), 0), 2)::float AS "uptimePercent",
       ROUND(AVG(response_time_ms) FILTER (WHERE is_up))::int AS "avgResponseTimeMs",
       ROUND(
         percentile_cont(0.95) WITHIN GROUP (ORDER BY response_time_ms) FILTER (WHERE is_up)
       )::int AS "p95ResponseTimeMs"
     FROM checks
     WHERE monitor_id = $1
       AND checked_at >= NOW() - make_interval(hours => $2)`,
    [monitorId, periodHours],
  );

  const lastCheckResult = await pool.query<LastCheckRow>(
    `SELECT is_up AS "isUp", checked_at AS "checkedAt"
     FROM checks
     WHERE monitor_id = $1
     ORDER BY checked_at DESC
     LIMIT 1`,
    [monitorId],
  );

  const lastCheck = lastCheckResult.rows[0];

  return {
    monitorId,
    periodHours,
    currentStatus: lastCheck ? (lastCheck.isUp ? 'up' : 'down') : 'unknown',
    lastCheckedAt: lastCheck?.checkedAt ?? null,
    ...statsResult.rows[0],
  };
};