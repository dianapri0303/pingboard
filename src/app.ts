import express from 'express';
import { checkDatabase } from './db.js';

export const app = express();

app.use(express.json());

app.get('/health', async (_req, res) => {
  const isDatabaseUp = await checkDatabase();

  res.status(isDatabaseUp ? 200 : 503).json({
    status: isDatabaseUp ? 'ok' : 'degraded',
    database: isDatabaseUp ? 'up' : 'down',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});