import { app } from './app.js';

const PORT = Number(process.env.PORT) || 8080;

const server = app.listen(PORT);

server.on('listening', () => {
  console.log(`PingBoard API is running on port ${PORT}`);
});

server.on('error', (error) => {
  console.error('Server failed to start:', error.message);
  process.exit(1);
});