import { app } from './app.js';
import { pool } from './db.js';
import { migrate } from './migrate.js';
import { startScheduler } from './scheduler.js';

const PORT = Number(process.env.PORT ?? 8080);

const start = async () => {
  await migrate();

  const server = app.listen(PORT);

  server.on('listening', () => {
    console.log(`PingBoard API is running on port ${PORT}`);
  });

  server.on('error', (error) => {
    console.error('Server failed to start:', error.message);
    process.exit(1);
  });

  const scheduler = startScheduler();

  const shutdown = (signal: string) => {
    console.log(`${signal} received, shutting down`);
    void scheduler.stop();
    server.close(async () => {
      await pool.end();
      console.log('Shutdown complete');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

start().catch((error) => {
  console.error('Failed to start:', error);
  process.exit(1);
});