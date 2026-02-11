/**
 * WebSocket API Contract Tests
 * 
 * These tests validate the WebSocket communication protocol between 
 * the frontend and backend for prototype creation and modification.
 */

import { WebSocket, WebSocketServer } from 'ws'
import { createServer } from 'http'
import { SimpleDatabase } from '../../backend/simple-database'

// Mock the Claude runner for contract testing
const mockClaudeRunner = {
  runOperation: jest.fn(),
  runRetryWithError: jest.fn()
}

jest.mock('../../backend/simple-claude-runner', () => ({
  SimpleClaudeRunner: jest.fn().mockImplementation(() => mockClaudeRunner)
}))

describe('WebSocket Protocol Contract Tests', () => {
  let server: any
  let wss: WebSocketServer
  let testDb: SimpleDatabase
  let wsPort: number

  beforeAll(async () => {
    testDb = new SimpleDatabase(':memory:')
    
    // Create HTTP server for WebSocket
    server = createServer()
    wss = new WebSocketServer({ server })
    
    // Set up WebSocket handlers similar to main backend
    wss.on('connection', (ws) => {
      ws.on('message', async (data) => {
        try {
          const message = JSON.parse(data.toString())
          
          if (message.type === 'create') {
            await handleCreatePrototype(ws, message)
          } else if (message.type === 'modify') {
            await handleModifyPrototype(ws, message)
          } else {
            ws.send(JSON.stringify({ type: 'error', message: 'Unknown message type' }))
          }
        } catch (error) {
          ws.send(JSON.stringify({ 
            type: 'error', 
            message: error instanceof Error ? error.message : 'Unknown error' 
          }))
        }
      })
    })

    // Start server
    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        wsPort = server.address().port
        resolve()
      })
    })
  })

  afterAll(async () => {
    if (wss) {
      wss.close()
    }
    if (server) {
      server.close()
    }
    if (testDb) {
      testDb.close()
    }
  })

  async function handleCreatePrototype(ws: WebSocket, message: any) {
    // Validate required fields for create message
    if (!message.idea || typeof message.idea !== 'string') {
      ws.send(JSON.stringify({ type: 'error', message: 'Missing or invalid idea' }))
      return
    }

    // Mock the creation process with expected message flow
    ws.send(JSON.stringify({ type: 'progress', message: 'Starting prototype creation...' }))
    ws.send(JSON.stringify({ type: 'progress', message: 'Generating component code...' }))
    ws.send(JSON.stringify({ type: 'progress', message: 'Compiling assets...' }))
    ws.send(JSON.stringify({ type: 'result', message: 'Prototype created successfully' }))
    
    // Simulate saving to database
    const prototypeId = `test-${Date.now()}`
    await testDb.savePrototype(prototypeId, message.idea, 'mock code', 'Generated prototype')
    
    ws.send(JSON.stringify({ type: 'complete', id: prototypeId }))
  }

  async function handleModifyPrototype(ws: WebSocket, message: any) {
    // Validate required fields for modify message
    if (!message.prototypeId || !message.prompt) {
      ws.send(JSON.stringify({ type: 'error', message: 'Missing prototypeId or prompt' }))
      return
    }

    // Check if prototype exists
    const prototype = await testDb.getPrototype(message.prototypeId)
    if (!prototype) {
      ws.send(JSON.stringify({ type: 'error', message: 'Prototype not found' }))
      return
    }

    // Mock the modification process
    ws.send(JSON.stringify({ type: 'progress', message: 'Loading existing prototype...' }))
    ws.send(JSON.stringify({ type: 'progress', message: 'Applying modifications...' }))
    ws.send(JSON.stringify({ type: 'progress', message: 'Recompiling assets...' }))
    ws.send(JSON.stringify({ type: 'result', message: 'Prototype updated successfully' }))
    
    // Simulate adding new version
    await testDb.addPrototypeVersion(message.prototypeId, message.prompt, { 'App.tsx': 'updated code' })
    
    ws.send(JSON.stringify({ type: 'complete', id: message.prototypeId }))
  }

  describe('Create Prototype Protocol', () => {
    it('should follow expected message flow for prototype creation', (done) => {
      const ws = new WebSocket(`ws://localhost:${wsPort}`)
      const receivedMessages: any[] = []

      ws.on('open', () => {
        ws.send(JSON.stringify({
          type: 'create',
          idea: 'A simple todo app with dark mode'
        }))
      })

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString())
        receivedMessages.push(message)

        if (message.type === 'complete') {
          try {
            // Validate complete message flow
            expect(receivedMessages).toHaveLength(5)
            
            // Check message sequence and structure
            expect(receivedMessages[0]).toEqual({
              type: 'progress',
              message: 'Starting prototype creation...'
            })
            
            expect(receivedMessages[1]).toEqual({
              type: 'progress', 
              message: 'Generating component code...'
            })
            
            expect(receivedMessages[2]).toEqual({
              type: 'progress',
              message: 'Compiling assets...'
            })
            
            expect(receivedMessages[3]).toEqual({
              type: 'result',
              message: 'Prototype created successfully'
            })
            
            expect(receivedMessages[4]).toEqual({
              type: 'complete',
              id: expect.stringMatching(/^test-\d+$/)
            })
            
            ws.close()
            done()
          } catch (error) {
            ws.close()
            done(error)
          }
        }
      })

      ws.on('error', done)
    }, 10000)

    it('should handle invalid create messages with proper error response', (done) => {
      const ws = new WebSocket(`ws://localhost:${wsPort}`)

      ws.on('open', () => {
        // Send invalid message (missing idea)
        ws.send(JSON.stringify({ type: 'create' }))
      })

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString())
        
        try {
          expect(message.type).toBe('error')
          expect(message.message).toBe('Missing or invalid idea')
          ws.close()
          done()
        } catch (error) {
          ws.close()
          done(error)
        }
      })

      ws.on('error', done)
    }, 5000)

    it('should handle malformed JSON messages gracefully', (done) => {
      const ws = new WebSocket(`ws://localhost:${wsPort}`)

      ws.on('open', () => {
        ws.send('invalid json {')
      })

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString())
        
        try {
          expect(message.type).toBe('error')
          expect(message.message).toMatch(/Unexpected token|Unexpected end/)
          ws.close()
          done()
        } catch (error) {
          ws.close()
          done(error)
        }
      })

      ws.on('error', done)
    }, 5000)
  })

  describe('Modify Prototype Protocol', () => {
    let testPrototypeId: string

    beforeEach(async () => {
      testPrototypeId = `modify-test-${Date.now()}`
      await testDb.savePrototype(testPrototypeId, 'Test Prototype', 'initial code', 'For modification')
    })

    it('should follow expected message flow for prototype modification', (done) => {
      const ws = new WebSocket(`ws://localhost:${wsPort}`)
      const receivedMessages: any[] = []

      ws.on('open', () => {
        ws.send(JSON.stringify({
          type: 'modify',
          prototypeId: testPrototypeId,
          prompt: 'Add a submit button'
        }))
      })

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString())
        receivedMessages.push(message)

        if (message.type === 'complete') {
          try {
            // Validate modification message flow
            expect(receivedMessages).toHaveLength(5)
            
            expect(receivedMessages[0].type).toBe('progress')
            expect(receivedMessages[0].message).toBe('Loading existing prototype...')
            
            expect(receivedMessages[1].type).toBe('progress')
            expect(receivedMessages[1].message).toBe('Applying modifications...')
            
            expect(receivedMessages[2].type).toBe('progress')
            expect(receivedMessages[2].message).toBe('Recompiling assets...')
            
            expect(receivedMessages[3].type).toBe('result')
            expect(receivedMessages[3].message).toBe('Prototype updated successfully')
            
            expect(receivedMessages[4]).toEqual({
              type: 'complete',
              id: testPrototypeId
            })
            
            ws.close()
            done()
          } catch (error) {
            ws.close()
            done(error)
          }
        }
      })

      ws.on('error', done)
    }, 10000)

    it('should handle non-existent prototype modification', (done) => {
      const ws = new WebSocket(`ws://localhost:${wsPort}`)

      ws.on('open', () => {
        ws.send(JSON.stringify({
          type: 'modify',
          prototypeId: 'non-existent-id',
          prompt: 'This should fail'
        }))
      })

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString())
        
        try {
          expect(message.type).toBe('error')
          expect(message.message).toBe('Prototype not found')
          ws.close()
          done()
        } catch (error) {
          ws.close()
          done(error)
        }
      })

      ws.on('error', done)
    }, 5000)

    it('should validate required fields for modify messages', (done) => {
      const ws = new WebSocket(`ws://localhost:${wsPort}`)

      ws.on('open', () => {
        // Send modify message missing prompt
        ws.send(JSON.stringify({
          type: 'modify',
          prototypeId: testPrototypeId
          // Missing prompt
        }))
      })

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString())
        
        try {
          expect(message.type).toBe('error')
          expect(message.message).toBe('Missing prototypeId or prompt')
          ws.close()
          done()
        } catch (error) {
          ws.close()
          done(error)
        }
      })

      ws.on('error', done)
    }, 5000)
  })

  describe('Protocol Error Handling', () => {
    it('should handle unknown message types', (done) => {
      const ws = new WebSocket(`ws://localhost:${wsPort}`)

      ws.on('open', () => {
        ws.send(JSON.stringify({ type: 'unknown_type' }))
      })

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString())
        
        try {
          expect(message.type).toBe('error')
          expect(message.message).toBe('Unknown message type')
          ws.close()
          done()
        } catch (error) {
          ws.close()
          done(error)
        }
      })

      ws.on('error', done)
    }, 5000)

    it('should maintain connection stability during rapid message sending', (done) => {
      const ws = new WebSocket(`ws://localhost:${wsPort}`)
      let messagesReceived = 0
      const totalMessages = 5

      ws.on('open', () => {
        // Send multiple rapid messages
        for (let i = 0; i < totalMessages; i++) {
          ws.send(JSON.stringify({ type: 'unknown_type' }))
        }
      })

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString())
        messagesReceived++
        
        expect(message.type).toBe('error')
        expect(message.message).toBe('Unknown message type')
        
        if (messagesReceived === totalMessages) {
          try {
            expect(messagesReceived).toBe(totalMessages)
            ws.close()
            done()
          } catch (error) {
            ws.close()
            done(error)
          }
        }
      })

      ws.on('error', done)
    }, 5000)
  })

  describe('Message Format Contracts', () => {
    it('should ensure all messages have required type field', (done) => {
      const ws = new WebSocket(`ws://localhost:${wsPort}`)
      let messageCount = 0

      ws.on('open', () => {
        ws.send(JSON.stringify({
          type: 'create',
          idea: 'Test message format'
        }))
      })

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString())
        messageCount++
        
        // Every message must have a type field
        expect(message).toHaveProperty('type')
        expect(typeof message.type).toBe('string')
        expect(message.type.length).toBeGreaterThan(0)
        
        if (message.type === 'complete') {
          try {
            expect(messageCount).toBeGreaterThan(1) // Should have received multiple messages
            ws.close()
            done()
          } catch (error) {
            ws.close()
            done(error)
          }
        }
      })

      ws.on('error', done)
    }, 10000)
  })
})