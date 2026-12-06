import express, { type NextFunction, type Request, type Response } from 'express';
import { checkDatabase } from './db.js';
import { monitorsRouter } from './routes/monitorsRouter.js';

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

app.use('/monitors', monitorsRouter);

app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use(
  (error: Error & { type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (error.type === 'entity.parse.failed') {
      res.status(400).json({ message: 'Invalid JSON' });
      return;
    }
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  },
);