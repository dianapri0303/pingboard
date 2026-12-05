import express, { type NextFunction, type Request, type Response } from 'express';
import { checkDatabase } from './db.js';
import { listMonitors } from './monitors.js';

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

app.get('/monitors', async (_req, res) => {
  const monitors = await listMonitors();
  res.json(monitors);
});

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error);
  res.status(500).json({ message: 'Internal server error' });
});