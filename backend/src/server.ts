import http from 'http';
import { WebSocketServer } from 'ws';
import { createApp } from './app';
import { env } from './config/env';
import { logger } from './lib/logger';
import { realtimeHub } from './services/realtime.hub';
import { startReminderWorker } from './services/reminder.worker';

const app = createApp();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

realtimeHub.attachWebSocketServer(wss);

if (env.NODE_ENV !== 'test') {
  startReminderWorker();
}

server.listen(env.PORT, () => {
  logger.info(`Track Tech API running on http://localhost:${env.PORT}`);
});
