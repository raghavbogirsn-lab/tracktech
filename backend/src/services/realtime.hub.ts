import { WebSocket, WebSocketServer } from 'ws';
import { Response } from 'express';
import { logger } from '../lib/logger';

interface SseClient {
  id: string;
  userId?: string;
  trainNumber?: string;
  res: Response;
}

class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private sseClients: Map<string, SseClient> = new Map();

  attachWebSocketServer(wss: WebSocketServer) {
    this.wss = wss;
    wss.on('connection', (ws) => {
      ws.send(JSON.stringify({ event: 'CONNECTED', ts: new Date().toISOString() }));
      ws.on('error', (err) => {
        logger.warn('WebSocket client error', { message: err.message });
      });
    });
  }

  registerSseClient(id: string, res: Response, filter?: { userId?: string; trainNumber?: string }) {
    this.sseClients.set(id, { id, res, ...filter });
    res.on('close', () => {
      this.sseClients.delete(id);
    });
  }

  broadcastTrainUpdate(trainNumber: string, payload: unknown) {
    const message = JSON.stringify({ event: 'TRAIN_LIVE_UPDATE', trainNumber, data: payload, ts: new Date().toISOString() });

    if (this.wss) {
      this.wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      });
    }

    for (const client of this.sseClients.values()) {
      if (!client.trainNumber || client.trainNumber === trainNumber) {
        client.res.write(`event: TRAIN_LIVE_UPDATE\ndata: ${message}\n\n`);
      }
    }
  }

  pushUserNotification(userId: string, payload: unknown) {
    const message = JSON.stringify({ event: 'NOTIFICATION', userId, data: payload, ts: new Date().toISOString() });

    if (this.wss) {
      this.wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      });
    }

    for (const client of this.sseClients.values()) {
      if (client.userId === userId) {
        client.res.write(`event: NOTIFICATION\ndata: ${message}\n\n`);
      }
    }
  }
}

export const realtimeHub = new RealtimeHub();
