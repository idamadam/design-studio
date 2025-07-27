import { WebSocket } from 'ws';
import { WebSocketMessage } from './types';

interface ClientSubscription {
  ws: WebSocket;
  subscribedJobs: Set<string>;
  clientId: string;
}

export default class WebSocketManager {
  private clients: Map<string, ClientSubscription> = new Map();
  private jobSubscriptions: Map<string, Set<string>> = new Map(); // jobId -> Set of clientIds

  addClient(ws: WebSocket, clientId: string): void {
    const subscription: ClientSubscription = {
      ws,
      subscribedJobs: new Set(),
      clientId
    };
    
    this.clients.set(clientId, subscription);
    console.log(`WebSocket client ${clientId} connected`);
  }

  removeClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (client) {
      // Unsubscribe from all jobs
      client.subscribedJobs.forEach(jobId => {
        this.unsubscribeFromJob(clientId, jobId);
      });
      
      this.clients.delete(clientId);
      console.log(`WebSocket client ${clientId} disconnected`);
    }
  }

  subscribeToJob(clientId: string, jobId: string): boolean {
    const client = this.clients.get(clientId);
    if (!client) return false;

    client.subscribedJobs.add(jobId);
    
    if (!this.jobSubscriptions.has(jobId)) {
      this.jobSubscriptions.set(jobId, new Set());
    }
    this.jobSubscriptions.get(jobId)!.add(clientId);
    
    console.log(`Client ${clientId} subscribed to job ${jobId}`);
    return true;
  }

  unsubscribeFromJob(clientId: string, jobId: string): boolean {
    const client = this.clients.get(clientId);
    if (!client) return false;

    client.subscribedJobs.delete(jobId);
    
    const jobSubs = this.jobSubscriptions.get(jobId);
    if (jobSubs) {
      jobSubs.delete(clientId);
      if (jobSubs.size === 0) {
        this.jobSubscriptions.delete(jobId);
      }
    }
    
    console.log(`Client ${clientId} unsubscribed from job ${jobId}`);
    return true;
  }

  broadcastToJob(jobId: string, message: WebSocketMessage): void {
    const subscribers = this.jobSubscriptions.get(jobId);
    console.log(`Broadcasting to job ${jobId}: ${subscribers?.size || 0} subscribers`);
    
    if (!subscribers) {
      console.log(`No subscribers found for job ${jobId}`);
      return;
    }

    const messageStr = JSON.stringify(message);
    
    subscribers.forEach(clientId => {
      const client = this.clients.get(clientId);
      if (client && client.ws.readyState === WebSocket.OPEN) {
        try {
          console.log(`Sending message to client ${clientId} for job ${jobId}`);
          client.ws.send(messageStr);
        } catch (error) {
          console.error(`Error sending message to client ${clientId}:`, error);
          // Remove client if send fails
          this.removeClient(clientId);
        }
      } else {
        console.log(`Client ${clientId} not found or connection not open`);
      }
    });
  }

  sendToClient(clientId: string, message: WebSocketMessage): boolean {
    const client = this.clients.get(clientId);
    if (!client || client.ws.readyState !== WebSocket.OPEN) {
      return false;
    }

    try {
      client.ws.send(JSON.stringify(message));
      return true;
    } catch (error) {
      console.error(`Error sending message to client ${clientId}:`, error);
      this.removeClient(clientId);
      return false;
    }
  }

  getJobSubscribers(jobId: string): string[] {
    const subscribers = this.jobSubscriptions.get(jobId);
    return subscribers ? Array.from(subscribers) : [];
  }

  getClientSubscriptions(clientId: string): string[] {
    const client = this.clients.get(clientId);
    return client ? Array.from(client.subscribedJobs) : [];
  }

  getConnectedClients(): string[] {
    return Array.from(this.clients.keys());
  }

  isClientConnected(clientId: string): boolean {
    const client = this.clients.get(clientId);
    return client ? client.ws.readyState === WebSocket.OPEN : false;
  }

  cleanup(): void {
    this.clients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.close();
      }
    });
    this.clients.clear();
    this.jobSubscriptions.clear();
  }
}