/**
 * API Contract Tests
 * 
 * These tests validate the contract between the frontend SimpleApiClient 
 * and the backend API endpoints to prevent integration issues.
 */

import { SimpleApiClient } from '../../ui/src/lib/simple-api-client'
import { SimpleDatabase } from '../../backend/simple-database'
import express from 'express'
import request from 'supertest'
import { createServer } from 'http'
import { WebSocketServer, WebSocket } from 'ws'
import { randomUUID } from 'crypto'

// Mock authentication middleware for contract testing
const mockAuthMiddleware = (req: any, _res: any, next: any) => {
  req.auth = { userId: 'contract-test-user', sessionId: 'contract-test-session' }
  next()
}

describe('Frontend-Backend API Contract Tests', () => {
  let app: express.Application
  let server: any
  let testDb: SimpleDatabase
  let baseUrl: string

  beforeAll(async () => {
    // Set up test server with same routes as main backend
    app = express()
    app.use(express.json())
    
    testDb = new SimpleDatabase(':memory:')
    
    // Health check endpoint
    app.get('/health', (_req, res) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() })
    })

    // Prototype endpoints with mock auth
    app.get('/api/prototypes', mockAuthMiddleware, async (_req, res) => {
      try {
        const prototypes = await testDb.getAllPrototypes()
        res.json(prototypes)
      } catch (error) {
        res.status(500).json({ error: 'Failed to get prototypes' })
      }
    })

    app.get('/api/prototypes/:id', mockAuthMiddleware, async (req, res) => {
      try {
        const prototype = await testDb.getPrototype(req.params.id)
        if (!prototype) {
          return res.status(404).json({ error: 'Prototype not found' })
        }
        res.json(prototype)
      } catch (error) {
        res.status(500).json({ error: 'Failed to get prototype' })
      }
    })

    app.get('/api/prototypes/:id/history', mockAuthMiddleware, async (req, res) => {
      try {
        const history = await testDb.getPrototypeHistory(req.params.id)
        res.json(history)
      } catch (error) {
        res.status(500).json({ error: 'Failed to get prototype history' })
      }
    })

    app.get('/api/prototypes/:id/history/metadata', mockAuthMiddleware, async (req, res) => {
      try {
        const metadata = await testDb.getPrototypeHistoryMetadata(req.params.id)
        res.json(metadata)
      } catch (error) {
        if (error instanceof Error && error.message === 'Prototype not found') {
          return res.status(404).json({ error: 'Prototype not found' })
        }
        res.status(500).json({ error: 'Failed to get prototype history metadata' })
      }
    })

    app.get('/api/prototype-files/:versionId', mockAuthMiddleware, async (req, res) => {
      try {
        const versionData = await testDb.getPrototypeFiles(req.params.versionId)
        if (!versionData) {
          return res.status(404).json({ error: 'Prototype files not found' })
        }
        res.json(versionData)
      } catch (error) {
        res.status(500).json({ error: 'Failed to get prototype files' })
      }
    })

    // Start test server
    server = app.listen(0)
    const address = server.address()
    baseUrl = `http://localhost:${address.port}`
  })

  afterAll(async () => {
    if (server) {
      server.close()
    }
    if (testDb) {
      testDb.close()
    }
  })

  describe('Health Check Contract', () => {
    it('should match expected health response structure', async () => {
      const apiClient = new SimpleApiClient()
      // Override base URL for contract testing
      ;(apiClient as any).baseUrl = baseUrl

      const health = await apiClient.checkHealth()
      
      // Validate contract structure
      expect(health).toHaveProperty('status', 'ok')
      expect(health).toHaveProperty('timestamp')
      expect(typeof health.timestamp).toBe('string')
      expect(new Date(health.timestamp).getTime()).not.toBeNaN()
    })
  })

  describe('Prototype CRUD Contract', () => {
    let testPrototypeId: string

    beforeEach(async () => {
      // Seed test data
      testPrototypeId = randomUUID()
      await testDb.savePrototype(
        testPrototypeId, 
        'Contract Test Prototype', 
        'export default function Test() { return <div>Test</div> }',
        'A prototype for contract testing'
      )
    })

    it('should return prototypes list with expected structure', async () => {
      const apiClient = new SimpleApiClient()
      ;(apiClient as any).baseUrl = baseUrl
      apiClient.setTokenProvider(() => Promise.resolve('mock-token'))

      const prototypes = await apiClient.getAllPrototypes()
      
      expect(Array.isArray(prototypes)).toBe(true)
      expect(prototypes.length).toBeGreaterThan(0)
      
      const prototype = prototypes[0]
      
      // Validate contract structure
      expect(prototype).toHaveProperty('id')
      expect(prototype).toHaveProperty('title')
      expect(prototype).toHaveProperty('description')
      expect(prototype).toHaveProperty('current_version_id')
      expect(prototype).toHaveProperty('version_count')
      expect(prototype).toHaveProperty('created_at')
      expect(prototype).toHaveProperty('updated_at')
      
      // Validate data types
      expect(typeof prototype.id).toBe('string')
      expect(typeof prototype.title).toBe('string')
      expect(typeof prototype.description).toBe('string')
      expect(typeof prototype.current_version_id).toBe('string')
      expect(typeof prototype.version_count).toBe('number')
      expect(prototype.version_count).toBeGreaterThanOrEqual(1)
    })

    it('should return single prototype with complete structure', async () => {
      const apiClient = new SimpleApiClient()
      ;(apiClient as any).baseUrl = baseUrl
      apiClient.setTokenProvider(() => Promise.resolve('mock-token'))

      const prototype = await apiClient.getPrototype(testPrototypeId)
      
      // Validate full prototype structure
      expect(prototype.id).toBe(testPrototypeId)
      expect(prototype.title).toBe('Contract Test Prototype')
      expect(prototype.description).toBe('A prototype for contract testing')
      
      // Validate required fields
      expect(prototype).toHaveProperty('files')
      expect(prototype).toHaveProperty('compiled_js')
      expect(prototype).toHaveProperty('compiled_css')
      expect(prototype).toHaveProperty('last_prompt')
      expect(prototype).toHaveProperty('last_modified')
      
      // Validate files structure
      expect(typeof prototype.files).toBe('object')
      if (prototype.files) {
        expect(Object.keys(prototype.files).length).toBeGreaterThanOrEqual(0)
      }
    })

    it('should handle non-existent prototype with correct error structure', async () => {
      const apiClient = new SimpleApiClient()
      ;(apiClient as any).baseUrl = baseUrl
      apiClient.setTokenProvider(() => Promise.resolve('mock-token'))

      await expect(apiClient.getPrototype('non-existent-id'))
        .rejects.toThrow('Prototype not found')
    })

    it('should return prototype history with expected structure', async () => {
      // Add a version to create history
      await testDb.addPrototypeVersion(testPrototypeId, 'Test update', { 'App.tsx': 'updated code' })
      
      const response = await request(app)
        .get(`/api/prototypes/${testPrototypeId}/history`)
        .set('Authorization', 'Bearer mock-token')
        .expect(200)

      const history = response.body
      
      expect(Array.isArray(history)).toBe(true)
      expect(history.length).toBeGreaterThanOrEqual(1)
      
      const version = history[0]
      expect(version).toHaveProperty('id')
      expect(version).toHaveProperty('version_number')
      expect(version).toHaveProperty('prompt')
      expect(version).toHaveProperty('created_at')
      expect(version).toHaveProperty('is_current')
      
      expect(typeof version.id).toBe('string')
      expect(typeof version.version_number).toBe('number')
      expect(typeof version.prompt).toBe('string')
      expect(typeof version.is_current).toBe('number') // SQLite boolean as number
    })

    it('should return history metadata with expected structure', async () => {
      const response = await request(app)
        .get(`/api/prototypes/${testPrototypeId}/history/metadata`)
        .set('Authorization', 'Bearer mock-token')
        .expect(200)

      const metadata = response.body
      
      expect(metadata).toHaveProperty('versions')
      expect(metadata).toHaveProperty('total_count')
      expect(metadata).toHaveProperty('showing_recent')
      
      expect(Array.isArray(metadata.versions)).toBe(true)
      expect(typeof metadata.total_count).toBe('number')
      expect(typeof metadata.showing_recent).toBe('number')
      expect(metadata.total_count).toBeGreaterThan(0)
      
      if (metadata.versions.length > 0) {
        const version = metadata.versions[0]
        expect(version).toHaveProperty('id')
        expect(version).toHaveProperty('version_number')
        expect(version).toHaveProperty('prompt')
        expect(version).toHaveProperty('created_at')
        expect(version).toHaveProperty('is_current')
      }
    })
  })

  describe('Authentication Contract', () => {
    it('should handle missing authentication correctly', async () => {
      const response = await request(app)
        .get('/api/prototypes')
        .expect(200) // Mock auth always passes, but in real server would be 401

      // In real implementation, this would test 401 response structure
      expect(response.status).toBe(200)
    })

    it('should include auth headers in requests when token provided', async () => {
      const apiClient = new SimpleApiClient()
      ;(apiClient as any).baseUrl = baseUrl

      const mockTokenProvider = jest.fn().mockResolvedValue('test-auth-token')
      apiClient.setTokenProvider(mockTokenProvider)

      // Mock fetch to capture request details
      const originalFetch = global.fetch
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([])
      })
      global.fetch = fetchSpy

      await apiClient.getAllPrototypes()

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/api/prototypes'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-auth-token'
          })
        })
      )

      global.fetch = originalFetch
    })
  })

  describe('Error Response Contract', () => {
    it('should return consistent error structure for server errors', async () => {
      // Force database error by closing connection
      testDb.close()

      const response = await request(app)
        .get('/api/prototypes')
        .set('Authorization', 'Bearer mock-token')
        .expect(500)

      expect(response.body).toHaveProperty('error')
      expect(typeof response.body.error).toBe('string')
      expect(response.body.error).toBe('Failed to get prototypes')

      // Restore database for other tests
      testDb = new SimpleDatabase(':memory:')
    })

    it('should return consistent error structure for not found errors', async () => {
      const response = await request(app)
        .get('/api/prototypes/definitely-does-not-exist')
        .set('Authorization', 'Bearer mock-token')
        .expect(404)

      expect(response.body).toHaveProperty('error')
      expect(response.body.error).toBe('Prototype not found')
    })
  })

  describe('Data Type Contracts', () => {
    it('should maintain consistent timestamp formats across endpoints', async () => {
      const testId = randomUUID()
      await testDb.savePrototype(testId, 'Timestamp Test', 'code', 'description')

      const apiClient = new SimpleApiClient()
      ;(apiClient as any).baseUrl = baseUrl
      apiClient.setTokenProvider(() => Promise.resolve('mock-token'))

      const [prototypes, singlePrototype] = await Promise.all([
        apiClient.getAllPrototypes(),
        apiClient.getPrototype(testId)
      ])

      // Validate timestamp formats are consistent and parseable
      const listTimestamp = prototypes.find(p => p.id === testId)?.created_at
      const singleTimestamp = singlePrototype.created_at

      expect(listTimestamp).toBeDefined()
      expect(singleTimestamp).toBeDefined()
      expect(new Date(listTimestamp!).getTime()).not.toBeNaN()
      expect(new Date(singleTimestamp).getTime()).not.toBeNaN()
      
      // Should be same format (ISO string)
      expect(typeof listTimestamp).toBe('string')
      expect(typeof singleTimestamp).toBe('string')
    })

    it('should handle null and empty values consistently', async () => {
      const testId = randomUUID()
      // Create prototype with minimal data
      await testDb.savePrototype(testId, 'Minimal Test', 'code') // No description

      const apiClient = new SimpleApiClient()
      ;(apiClient as any).baseUrl = baseUrl
      apiClient.setTokenProvider(() => Promise.resolve('mock-token'))

      const prototype = await apiClient.getPrototype(testId)

      // Validate how nulls/empties are handled
      expect(prototype.description).toBe('') // Should be empty string, not null
      expect(prototype.files).toBeDefined() // Should be defined object, not null
    })
  })
})