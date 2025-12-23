import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { EventEmitter } from 'events';
import { fileWatcherService } from '../services/FileWatcherService';
import { backgroundProcessor } from '../services/BackgroundProcessor';
import { cacheManager } from '../cache/CacheManager';

interface WSClient {
  id: string;
  ws: WebSocket;
  subscriptions: Set<string>;
  isAlive: boolean;
  lastActivity: Date;
}

interface WSMessage {
  type: string;
  channel?: string;
  data?: any;
  id?: string;
}

export class AllureWebSocketServer extends EventEmitter {
  private static instance: AllureWebSocketServer;
  private wss?: WebSocketServer;
  private clients: Map<string, WSClient> = new Map();
  private heartbeatInterval?: NodeJS.Timeout;
  private statsInterval?: NodeJS.Timeout;

  private constructor() {
    super();
  }

  static getInstance(): AllureWebSocketServer {
    if (!AllureWebSocketServer.instance) {
      AllureWebSocketServer.instance = new AllureWebSocketServer();
    }
    return AllureWebSocketServer.instance;
  }

  initialize(server: Server, path: string = '/ws'): void {
    if (this.wss) {
      console.log('WebSocket server already initialized');
      return;
    }

    this.wss = new WebSocketServer({ 
      server,
      path,
      perMessageDeflate: {
        zlibDeflateOptions: {
          chunkSize: 1024,
          memLevel: 7,
          level: 3
        },
        zlibInflateOptions: {
          chunkSize: 10 * 1024
        },
        clientNoContextTakeover: true,
        serverNoContextTakeover: true,
        serverMaxWindowBits: 10,
        concurrencyLimit: 10,
        threshold: 1024
      }
    });

    this.setupEventHandlers();
    this.startHeartbeat();
    this.startStatsReporting();
    this.setupDataListeners();

    console.log(`WebSocket server initialized on path: ${path}`);
  }

  private setupEventHandlers(): void {
    if (!this.wss) return;

    this.wss.on('connection', (ws: WebSocket, req) => {
      const clientId = this.generateClientId();
      const client: WSClient = {
        id: clientId,
        ws,
        subscriptions: new Set(),
        isAlive: true,
        lastActivity: new Date()
      };

      this.clients.set(clientId, client);
      console.log(`WebSocket client connected: ${clientId}`);

      // Send welcome message
      this.sendToClient(client, {
        type: 'connected',
        data: {
          clientId,
          timestamp: new Date().toISOString(),
          serverVersion: '2.0.0'
        }
      });

      // Handle client messages
      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString()) as WSMessage;
          this.handleClientMessage(client, message);
        } catch (error) {
          console.error('Invalid WebSocket message:', error);
          this.sendToClient(client, {
            type: 'error',
            data: { message: 'Invalid message format' }
          });
        }
      });

      // Handle pong messages
      ws.on('pong', () => {
        client.isAlive = true;
        client.lastActivity = new Date();
      });

      // Handle client disconnect
      ws.on('close', () => {
        console.log(`WebSocket client disconnected: ${clientId}`);
        this.clients.delete(clientId);
      });

      // Handle errors
      ws.on('error', (error) => {
        console.error(`WebSocket error for client ${clientId}:`, error);
      });
    });
  }

  private handleClientMessage(client: WSClient, message: WSMessage): void {
    client.lastActivity = new Date();

    switch (message.type) {
      case 'subscribe':
        if (message.channel) {
          client.subscriptions.add(message.channel);
          this.sendToClient(client, {
            type: 'subscribed',
            channel: message.channel,
            data: { success: true }
          });
          console.log(`Client ${client.id} subscribed to ${message.channel}`);
        }
        break;

      case 'unsubscribe':
        if (message.channel) {
          client.subscriptions.delete(message.channel);
          this.sendToClient(client, {
            type: 'unsubscribed',
            channel: message.channel,
            data: { success: true }
          });
        }
        break;

      case 'ping':
        this.sendToClient(client, {
          type: 'pong',
          data: { timestamp: new Date().toISOString() }
        });
        break;

      case 'get-stats':
        this.sendStatsToClient(client);
        break;

      case 'get-cache-status':
        this.sendToClient(client, {
          type: 'cache-status',
          data: cacheManager.getStats()
        });
        break;

      case 'get-job-status':
        if (message.data?.jobId) {
          const job = backgroundProcessor.getJobStatus(message.data.jobId);
          this.sendToClient(client, {
            type: 'job-status',
            data: job || { error: 'Job not found' }
          });
        }
        break;

      case 'refresh-data':
        const jobId = backgroundProcessor.scheduleFullScan(10);
        this.sendToClient(client, {
          type: 'refresh-scheduled',
          data: { jobId }
        });
        break;

      default:
        this.sendToClient(client, {
          type: 'error',
          data: { message: `Unknown message type: ${message.type}` }
        });
    }
  }

  private setupDataListeners(): void {
    // Listen for file changes
    fileWatcherService.on('reports-updated', (folders: string[]) => {
      this.broadcast('file-updates', {
        type: 'reports-updated',
        data: {
          folders,
          timestamp: new Date().toISOString()
        }
      });

      // Schedule incremental update
      backgroundProcessor.scheduleIncrementalUpdate(folders, 9);
    });

    // Listen for background job events
    backgroundProcessor.on('job-completed', (job) => {
      this.broadcast('jobs', {
        type: 'job-completed',
        data: {
          jobId: job.id,
          jobType: job.type,
          result: job.result,
          timestamp: job.completedAt
        }
      });
    });

    backgroundProcessor.on('job-failed', (job) => {
      this.broadcast('jobs', {
        type: 'job-failed',
        data: {
          jobId: job.id,
          jobType: job.type,
          error: job.error,
          timestamp: job.completedAt
        }
      });
    });
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((client) => {
        if (!client.isAlive) {
          console.log(`Terminating inactive client: ${client.id}`);
          client.ws.terminate();
          this.clients.delete(client.id);
          return;
        }

        client.isAlive = false;
        client.ws.ping();
      });
    }, 30000); // 30 seconds
  }

  private startStatsReporting(): void {
    this.statsInterval = setInterval(() => {
      const stats = this.getServerStats();
      this.broadcast('stats', {
        type: 'server-stats',
        data: stats
      });
    }, 60000); // Every minute
  }

  private sendToClient(client: WSClient, message: WSMessage): void {
    if (client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(JSON.stringify(message));
      } catch (error) {
        console.error(`Error sending to client ${client.id}:`, error);
      }
    }
  }

  private broadcast(channel: string, message: WSMessage): void {
    const subscribedClients = Array.from(this.clients.values())
      .filter(client => client.subscriptions.has(channel) || client.subscriptions.has('*'));

    subscribedClients.forEach(client => {
      this.sendToClient(client, { ...message, channel });
    });

    if (subscribedClients.length > 0) {
      console.log(`Broadcast to ${subscribedClients.length} clients on channel: ${channel}`);
    }
  }

  private sendStatsToClient(client: WSClient): void {
    const stats = this.getServerStats();
    this.sendToClient(client, {
      type: 'server-stats',
      data: stats
    });
  }

  private getServerStats(): any {
    return {
      connectedClients: this.clients.size,
      backgroundJobs: backgroundProcessor.getStats(),
      cache: cacheManager.getStats(),
      fileWatcher: {
        isRunning: fileWatcherService.isRunning(),
        watchPath: fileWatcherService.getWatchPath()
      },
      timestamp: new Date().toISOString()
    };
  }

  private generateClientId(): string {
    return `client-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public methods

  broadcastUpdate(type: string, data: any): void {
    this.broadcast('updates', {
      type,
      data,
      id: `update-${Date.now()}`
    });
  }

  getConnectedClients(): number {
    return this.clients.size;
  }

  disconnectClient(clientId: string): boolean {
    const client = this.clients.get(clientId);
    if (client) {
      client.ws.close();
      this.clients.delete(clientId);
      return true;
    }
    return false;
  }

  shutdown(): void {
    // Clear intervals
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
    }

    // Close all client connections
    this.clients.forEach(client => {
      client.ws.close(1000, 'Server shutting down');
    });
    this.clients.clear();

    // Close WebSocket server
    if (this.wss) {
      this.wss.close();
      this.wss = undefined;
    }

    console.log('WebSocket server shut down');
  }
}

export const wsServer = AllureWebSocketServer.getInstance();