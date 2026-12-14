import { Router } from 'express';
import { checkUrl } from '../checker.js';
import { listChecks, saveCheck } from '../checks.js';
import { createMonitor, deleteMonitor, getMonitor, listMonitors } from '../monitors.js';
import { getMonitorStats } from '../stats.js';
import { createMonitorSchema, statsQuerySchema } from '../validation.js';

export const monitorsRouter = Router();

const parseId = (value: string): number | null => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';

monitorsRouter.get('/', async (_req, res) => {
  res.json(await listMonitors());
});

monitorsRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(400).json({ message: 'Invalid id' });
    return;
  }

  const monitor = await getMonitor(id);
  if (!monitor) {
    res.status(404).json({ message: 'Monitor not found' });
    return;
  }

  res.json(monitor);
});

monitorsRouter.post('/', async (req, res) => {
  const parsed = createMonitorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: 'Validation failed',
      errors: parsed.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const monitor = await createMonitor(parsed.data);
    res.status(201).json(monitor);
  } catch (error) {
    if (isUniqueViolation(error)) {
      res.status(409).json({ message: 'This URL is already monitored' });
      return;
    }
    throw error;
  }
});

monitorsRouter.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(400).json({ message: 'Invalid id' });
    return;
  }

  const deleted = await deleteMonitor(id);
  if (!deleted) {
    res.status(404).json({ message: 'Monitor not found' });
    return;
  }

  res.status(204).send();
});

monitorsRouter.post('/:id/check', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(400).json({ message: 'Invalid id' });
    return;
  }

  const monitor = await getMonitor(id);
  if (!monitor) {
    res.status(404).json({ message: 'Monitor not found' });
    return;
  }

  const result = await checkUrl(monitor.url);
  const check = await saveCheck(monitor.id, result);
  res.status(201).json(check);
});

monitorsRouter.get('/:id/checks', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(400).json({ message: 'Invalid id' });
    return;
  }

  const monitor = await getMonitor(id);
  if (!monitor) {
    res.status(404).json({ message: 'Monitor not found' });
    return;
  }

  res.json(await listChecks(id));
});

monitorsRouter.get('/:id/stats', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(400).json({ message: 'Invalid id' });
    return;
  }

  const query = statsQuerySchema.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ message: 'hours must be a whole number from 1 to 720' });
    return;
  }

  const monitor = await getMonitor(id);
  if (!monitor) {
    res.status(404).json({ message: 'Monitor not found' });
    return;
  }

  res.json(await getMonitorStats(id, query.data.hours));
});