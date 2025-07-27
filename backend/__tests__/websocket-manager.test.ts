import { WebSocket } from 'ws';
import WebSocketManager from '../websocket-manager';
import { WebSocketMessage } from '../types';

// Mock WebSocket interface
interface MockWebSocket {
  readyState: number;
  send: jest.MockedFunction<WebSocket['send']>;
  close: jest.MockedFunction<any>;
}

// Mock WebSocket constants (from ws library)
const WS_READY_STATES = {
  CONNECTING: 0,
  OPEN: 1,
  CLOSING: 2,
  CLOSED: 3
};

describe('WebSocketManager', () => {
  let wsManager: WebSocketManager;
  let mockWs1: MockWebSocket;
  let mockWs2: MockWebSocket;
  let client1Id: string;
  let client2Id: string;

  beforeEach(() => {
    wsManager = new WebSocketManager();
    client1Id = 'client-1';
    client2Id = 'client-2';
    
    mockWs1 = {
      readyState: WS_READY_STATES.OPEN,
      send: jest.fn(),
      close: jest.fn()
    };
    
    mockWs2 = {
      readyState: WS_READY_STATES.OPEN,
      send: jest.fn(),
      close: jest.fn()
    };
  });

  describe('addClient', () => {
    it('should add client to manager', () => {
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      
      expect(wsManager.isClientConnected(client1Id)).toBe(true);
      expect(wsManager.getConnectedClients()).toContain(client1Id);
    });

    it('should handle multiple clients', () => {
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      wsManager.addClient(mockWs2 as unknown as WebSocket, client2Id);
      
      expect(wsManager.getConnectedClients()).toHaveLength(2);
      expect(wsManager.getConnectedClients()).toContain(client1Id);
      expect(wsManager.getConnectedClients()).toContain(client2Id);
    });
  });

  describe('removeClient', () => {
    it('should remove client from manager', () => {
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      expect(wsManager.isClientConnected(client1Id)).toBe(true);
      
      wsManager.removeClient(client1Id);
      expect(wsManager.isClientConnected(client1Id)).toBe(false);
      expect(wsManager.getConnectedClients()).not.toContain(client1Id);
    });

    it('should unsubscribe client from all jobs when removing', () => {
      const jobId = 'test-job-123';
      
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      wsManager.subscribeToJob(client1Id, jobId);
      
      expect(wsManager.getJobSubscribers(jobId)).toContain(client1Id);
      
      wsManager.removeClient(client1Id);
      expect(wsManager.getJobSubscribers(jobId)).not.toContain(client1Id);
    });

    it('should handle removing non-existent client', () => {
      expect(() => {
        wsManager.removeClient('non-existent-client');
      }).not.toThrow();
    });
  });

  describe('subscribeToJob', () => {
    beforeEach(() => {
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      wsManager.addClient(mockWs2 as unknown as WebSocket, client2Id);
    });

    it('should subscribe client to job', () => {
      const jobId = 'test-job-123';
      
      const result = wsManager.subscribeToJob(client1Id, jobId);
      
      expect(result).toBe(true);
      expect(wsManager.getJobSubscribers(jobId)).toContain(client1Id);
      expect(wsManager.getClientSubscriptions(client1Id)).toContain(jobId);
    });

    it('should allow multiple clients to subscribe to same job', () => {
      const jobId = 'test-job-123';
      
      wsManager.subscribeToJob(client1Id, jobId);
      wsManager.subscribeToJob(client2Id, jobId);
      
      const subscribers = wsManager.getJobSubscribers(jobId);
      expect(subscribers).toContain(client1Id);
      expect(subscribers).toContain(client2Id);
      expect(subscribers).toHaveLength(2);
    });

    it('should allow client to subscribe to multiple jobs', () => {
      wsManager.subscribeToJob(client1Id, 'job-1');
      wsManager.subscribeToJob(client1Id, 'job-2');
      
      const subscriptions = wsManager.getClientSubscriptions(client1Id);
      expect(subscriptions).toContain('job-1');
      expect(subscriptions).toContain('job-2');
      expect(subscriptions).toHaveLength(2);
    });

    it('should return false for non-existent client', () => {
      const result = wsManager.subscribeToJob('non-existent', 'job-123');
      expect(result).toBe(false);
    });
  });

  describe('unsubscribeFromJob', () => {
    beforeEach(() => {
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      wsManager.addClient(mockWs2 as unknown as WebSocket, client2Id);
    });

    it('should unsubscribe client from job', () => {
      const jobId = 'test-job-123';
      
      wsManager.subscribeToJob(client1Id, jobId);
      expect(wsManager.getJobSubscribers(jobId)).toContain(client1Id);
      
      const result = wsManager.unsubscribeFromJob(client1Id, jobId);
      
      expect(result).toBe(true);
      expect(wsManager.getJobSubscribers(jobId)).not.toContain(client1Id);
      expect(wsManager.getClientSubscriptions(client1Id)).not.toContain(jobId);
    });

    it('should only unsubscribe specific client', () => {
      const jobId = 'test-job-123';
      
      wsManager.subscribeToJob(client1Id, jobId);
      wsManager.subscribeToJob(client2Id, jobId);
      
      wsManager.unsubscribeFromJob(client1Id, jobId);
      
      expect(wsManager.getJobSubscribers(jobId)).not.toContain(client1Id);
      expect(wsManager.getJobSubscribers(jobId)).toContain(client2Id);
    });

    it('should clean up empty job subscriptions', () => {
      const jobId = 'test-job-123';
      
      wsManager.subscribeToJob(client1Id, jobId);
      expect(wsManager.getJobSubscribers(jobId)).toHaveLength(1);
      
      wsManager.unsubscribeFromJob(client1Id, jobId);
      expect(wsManager.getJobSubscribers(jobId)).toHaveLength(0);
    });

    it('should return false for non-existent client', () => {
      const result = wsManager.unsubscribeFromJob('non-existent', 'job-123');
      expect(result).toBe(false);
    });
  });

  describe('broadcastToJob', () => {
    beforeEach(() => {
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      wsManager.addClient(mockWs2 as unknown as WebSocket, client2Id);
    });

    it('should send message to all job subscribers', () => {
      const jobId = 'test-job-123';
      const message: WebSocketMessage = {
        type: 'action',
        data: { type: 'tool_use', name: 'edit', content: 'test' },
        timestamp: Date.now()
      };
      
      wsManager.subscribeToJob(client1Id, jobId);
      wsManager.subscribeToJob(client2Id, jobId);
      
      wsManager.broadcastToJob(jobId, message);
      
      expect(mockWs1.send).toHaveBeenCalledWith(JSON.stringify(message));
      expect(mockWs2.send).toHaveBeenCalledWith(JSON.stringify(message));
    });

    it('should only send to subscribers of specific job', () => {
      const message: WebSocketMessage = {
        type: 'output',
        data: 'test output',
        timestamp: Date.now()
      };
      
      wsManager.subscribeToJob(client1Id, 'job-1');
      wsManager.subscribeToJob(client2Id, 'job-2');
      
      wsManager.broadcastToJob('job-1', message);
      
      expect(mockWs1.send).toHaveBeenCalledWith(JSON.stringify(message));
      expect(mockWs2.send).not.toHaveBeenCalled();
    });

    it('should handle broadcast to job with no subscribers', () => {
      const message: WebSocketMessage = {
        type: 'complete',
        data: { status: 'completed' },
        timestamp: Date.now()
      };
      
      expect(() => {
        wsManager.broadcastToJob('non-existent-job', message);
      }).not.toThrow();
    });

    it('should skip closed WebSocket connections', () => {
      const jobId = 'test-job-123';
      const message: WebSocketMessage = {
        type: 'action',
        data: { test: 'data' },
        timestamp: Date.now()
      };
      
      // Set one WebSocket to closed state
      mockWs1.readyState = WS_READY_STATES.CLOSED;
      
      wsManager.subscribeToJob(client1Id, jobId);
      wsManager.subscribeToJob(client2Id, jobId);
      
      wsManager.broadcastToJob(jobId, message);
      
      expect(mockWs1.send).not.toHaveBeenCalled();
      expect(mockWs2.send).toHaveBeenCalledWith(JSON.stringify(message));
    });

    it('should handle send errors gracefully', () => {
      const jobId = 'test-job-123';
      const message: WebSocketMessage = {
        type: 'action',
        data: { test: 'data' },
        timestamp: Date.now()
      };
      
      mockWs1.send.mockImplementation(() => {
        throw new Error('Send failed');
      });
      
      wsManager.subscribeToJob(client1Id, jobId);
      wsManager.subscribeToJob(client2Id, jobId);
      
      expect(() => {
        wsManager.broadcastToJob(jobId, message);
      }).not.toThrow();
      
      // Client should be removed after send error
      expect(wsManager.isClientConnected(client1Id)).toBe(false);
      // Second WebSocket should still receive the message
      expect(mockWs2.send).toHaveBeenCalledWith(JSON.stringify(message));
    });
  });

  describe('sendToClient', () => {
    beforeEach(() => {
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
    });

    it('should send message to specific client', () => {
      const message: WebSocketMessage = {
        type: 'action',
        data: { test: 'data' },
        timestamp: Date.now()
      };
      
      const result = wsManager.sendToClient(client1Id, message);
      
      expect(result).toBe(true);
      expect(mockWs1.send).toHaveBeenCalledWith(JSON.stringify(message));
    });

    it('should return false for non-existent client', () => {
      const message: WebSocketMessage = {
        type: 'action',
        data: { test: 'data' },
        timestamp: Date.now()
      };
      
      const result = wsManager.sendToClient('non-existent', message);
      expect(result).toBe(false);
    });

    it('should return false for closed connection', () => {
      const message: WebSocketMessage = {
        type: 'action',
        data: { test: 'data' },
        timestamp: Date.now()
      };
      
      mockWs1.readyState = WS_READY_STATES.CLOSED;
      
      const result = wsManager.sendToClient(client1Id, message);
      expect(result).toBe(false);
    });

    it('should handle send errors', () => {
      const message: WebSocketMessage = {
        type: 'action',
        data: { test: 'data' },
        timestamp: Date.now()
      };
      
      mockWs1.send.mockImplementation(() => {
        throw new Error('Send failed');
      });
      
      const result = wsManager.sendToClient(client1Id, message);
      
      expect(result).toBe(false);
      expect(wsManager.isClientConnected(client1Id)).toBe(false);
    });
  });

  describe('utility methods', () => {
    beforeEach(() => {
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      wsManager.addClient(mockWs2 as unknown as WebSocket, client2Id);
    });

    it('should get job subscribers', () => {
      const jobId = 'test-job-123';
      
      wsManager.subscribeToJob(client1Id, jobId);
      wsManager.subscribeToJob(client2Id, jobId);
      
      const subscribers = wsManager.getJobSubscribers(jobId);
      expect(subscribers).toContain(client1Id);
      expect(subscribers).toContain(client2Id);
      expect(subscribers).toHaveLength(2);
    });

    it('should get client subscriptions', () => {
      wsManager.subscribeToJob(client1Id, 'job-1');
      wsManager.subscribeToJob(client1Id, 'job-2');
      
      const subscriptions = wsManager.getClientSubscriptions(client1Id);
      expect(subscriptions).toContain('job-1');
      expect(subscriptions).toContain('job-2');
      expect(subscriptions).toHaveLength(2);
    });

    it('should get connected clients', () => {
      const clients = wsManager.getConnectedClients();
      expect(clients).toContain(client1Id);
      expect(clients).toContain(client2Id);
      expect(clients).toHaveLength(2);
    });

    it('should check if client is connected', () => {
      expect(wsManager.isClientConnected(client1Id)).toBe(true);
      expect(wsManager.isClientConnected('non-existent')).toBe(false);
      
      mockWs1.readyState = WS_READY_STATES.CLOSED;
      expect(wsManager.isClientConnected(client1Id)).toBe(false);
    });
  });

  describe('cleanup', () => {
    beforeEach(() => {
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      wsManager.addClient(mockWs2 as unknown as WebSocket, client2Id);
      wsManager.subscribeToJob(client1Id, 'job-1');
      wsManager.subscribeToJob(client2Id, 'job-2');
    });

    it('should close all connections and clear data', () => {
      wsManager.cleanup();
      
      expect(mockWs1.close).toHaveBeenCalled();
      expect(mockWs2.close).toHaveBeenCalled();
      expect(wsManager.getConnectedClients()).toHaveLength(0);
      expect(wsManager.getJobSubscribers('job-1')).toHaveLength(0);
      expect(wsManager.getJobSubscribers('job-2')).toHaveLength(0);
    });

    it('should handle cleanup with already closed connections', () => {
      mockWs1.readyState = WS_READY_STATES.CLOSED;
      
      expect(() => {
        wsManager.cleanup();
      }).not.toThrow();
      
      expect(mockWs1.close).not.toHaveBeenCalled();
      expect(mockWs2.close).toHaveBeenCalled();
    });
  });

  describe('complex scenarios', () => {
    it('should handle multiple clients, jobs, and operations', () => {
      // Add clients
      wsManager.addClient(mockWs1 as unknown as WebSocket, client1Id);
      wsManager.addClient(mockWs2 as unknown as WebSocket, client2Id);
      
      // Subscribe to various jobs
      wsManager.subscribeToJob(client1Id, 'job-1');
      wsManager.subscribeToJob(client1Id, 'job-2');
      wsManager.subscribeToJob(client2Id, 'job-1');
      
      // Broadcast messages
      const message1: WebSocketMessage = { type: 'action', data: { job: 1 }, timestamp: Date.now() };
      const message2: WebSocketMessage = { type: 'action', data: { job: 2 }, timestamp: Date.now() };
      
      wsManager.broadcastToJob('job-1', message1);
      wsManager.broadcastToJob('job-2', message2);
      
      // Verify messages sent correctly
      expect(mockWs1.send).toHaveBeenCalledWith(JSON.stringify(message1));
      expect(mockWs1.send).toHaveBeenCalledWith(JSON.stringify(message2));
      expect(mockWs2.send).toHaveBeenCalledWith(JSON.stringify(message1));
      expect(mockWs2.send).not.toHaveBeenCalledWith(JSON.stringify(message2));
      
      // Unsubscribe and verify
      wsManager.unsubscribeFromJob(client1Id, 'job-1');
      jest.clearAllMocks();
      
      wsManager.broadcastToJob('job-1', message1);
      expect(mockWs1.send).not.toHaveBeenCalled();
      expect(mockWs2.send).toHaveBeenCalledWith(JSON.stringify(message1));
    });
  });
});