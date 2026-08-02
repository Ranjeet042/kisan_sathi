// Server entrypoint. Wires Express, middleware, routes, and the database.

import 'dotenv/config';
import http from 'http';
import app from './app.js';
import { connectDB } from './config/db.js';
import { initCache } from './services/cache.service.js';
import { startSchedulers, stopSchedulers } from './services/scheduler.service.js';

const PORT = Number(process.env.PORT || 5000);

async function bootstrap() {
  // Connect MongoDB first so models and routes are ready when the listener opens.
  await connectDB();
  initCache();
  startSchedulers();

  // Create a single HTTP server so we can later attach Socket.IO for realtime chat/notifications.
  const server = http.createServer(app);
  server.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`[kisansathi-server] listening on http://localhost:${PORT}`);
  });

  // Graceful shutdown — close the server on SIGINT/SIGTERM so containers exit cleanly.
  const shutdown = (signal) => () => {
    // eslint-disable-next-line no-console
    console.log(`[kisansathi-server] ${signal} received, shutting down...`);
    stopSchedulers();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown('SIGINT'));
  process.on('SIGTERM', shutdown('SIGTERM'));

  // Never let a rejected promise or a thrown async callback disappear silently.
  process.on('unhandledRejection', (reason) => {
    // eslint-disable-next-line no-console
    console.error('[kisansathi-server] unhandled promise rejection', reason);
  });
  process.on('uncaughtException', (err) => {
    // eslint-disable-next-line no-console
    console.error('[kisansathi-server] uncaught exception — exiting', err);
    stopSchedulers();
    server.close(() => process.exit(1));
    setTimeout(() => process.exit(1), 5000).unref();
  });
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[kisansathi-server] fatal startup error', err);
  process.exit(1);
});
