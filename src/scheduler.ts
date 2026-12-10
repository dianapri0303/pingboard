import cron from 'node-cron';
import { checkUrl } from './checker.js';
import { saveCheck } from './checks.js';
import { listDueMonitors } from './monitors.js';

let isRunning = false;

export const runDueChecks = async (): Promise<void> => {
  if (isRunning) {
    console.log('Previous checks are still running, skipping this minute');
    return;
  }
  isRunning = true;

  try {
    const monitors = await listDueMonitors();

    await Promise.allSettled(
      monitors.map(async (monitor) => {
        const result = await checkUrl(monitor.url);
        await saveCheck(monitor.id, result);

        const details = result.isUp
          ? `${result.statusCode}, ${result.responseTimeMs} ms`
          : result.error;
        console.log(`${monitor.name}: ${result.isUp ? 'up' : 'down'} (${details})`);
      }),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Scheduled checks failed:', message);
  } finally {
    isRunning = false;
  }
};

export const startScheduler = () => {
  const task = cron.schedule('* * * * *', runDueChecks);
  console.log('Scheduler started: looking for due checks every minute');
  return task;
};