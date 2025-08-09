import fc from 'fast-check'
import { SimpleApiClient } from '@/lib/simple-api-client'
import { createMockPrototype, createMockErrorResponse } from '../utils/test-factories'

describe('Property-Based Data Validation Tests', () => {
  let apiClient: SimpleApiClient
  let mockFetch: jest.SpyInstance
  let consoleSpy: jest.SpyInstance
  let consoleWarnSpy: jest.SpyInstance

  beforeEach(() => {
    // Mock console logs to reduce test noise
    consoleSpy = jest.spyOn(console, 'log').mockImplementation()
    consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation()
    
    mockFetch = jest.spyOn(global, 'fetch').mockImplementation()
    apiClient = new SimpleApiClient()
    apiClient.setTokenProvider(jest.fn().mockResolvedValue('test-token'))
  })

  afterEach(() => {
    mockFetch.mockRestore()
    consoleSpy?.mockRestore()
    consoleWarnSpy?.mockRestore()
  })

  describe('Prototype Data Validation', () => {
    it('should handle arbitrary prototype IDs correctly', () => {
      fc.assert(fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }).filter(id => 
          /^[a-zA-Z0-9-_]+$/.test(id) // Only alphanumeric, hyphens, underscores
        ), 
        async (prototypeId) => {
          const mockPrototype = createMockPrototype({ id: prototypeId })
          mockFetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.resolve(mockPrototype)
          })

          const result = await apiClient.getPrototype(prototypeId)
          
          expect(result.id).toBe(prototypeId)
          expect(mockFetch).toHaveBeenCalledWith(
            expect.stringContaining(`/api/prototypes/${prototypeId}`),
            expect.any(Object)
          )
        }
      ), { numRuns: 10 })
    })

    it('should handle various error status codes consistently', () => {
      fc.assert(fc.asyncProperty(
        fc.integer({ min: 400, max: 599 }),
        fc.string({ minLength: 1, maxLength: 50 }),
        async (statusCode, errorMessage) => {
          mockFetch.mockResolvedValueOnce(createMockErrorResponse(statusCode, errorMessage))

          await expect(apiClient.getAllPrototypes()).rejects.toThrow(
            `HTTP ${statusCode}: ${errorMessage}`
          )
        }
      ), { numRuns: 10 })
    })

    it('should validate prototype data structure invariants', () => {
      fc.assert(fc.asyncProperty(
        fc.record({
          id: fc.string({ minLength: 1 }),
          title: fc.string({ minLength: 1, maxLength: 200 }),
          description: fc.string({ maxLength: 1000 }),
          version_count: fc.integer({ min: 1, max: 1000 }),
          files_json: fc.string()
        }),
        async (prototypeData) => {
          const mockPrototype = createMockPrototype(prototypeData)
          mockFetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.resolve(mockPrototype)
          })

          const result = await apiClient.getPrototype(prototypeData.id)
          
          // Validate invariants that should always hold
          expect(result.id).toBe(prototypeData.id)
          expect(result.title).toBe(prototypeData.title)
          expect(result.version_count).toBeGreaterThanOrEqual(1)
          expect(typeof result.current_version_id).toBe('string')
          expect(result.current_version_id.length).toBeGreaterThan(0)
        }
      ), { numRuns: 10 })
    })
  })

  describe('API Client Resilience', () => {
    it('should handle malformed JSON responses gracefully', () => {
      fc.assert(fc.asyncProperty(
        fc.string().filter(str => {
          try { JSON.parse(str); return false } catch { return true }
        }),
        async (malformedJson) => {
          mockFetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.reject(new SyntaxError('Unexpected token'))
          })

          await expect(apiClient.getAllPrototypes()).rejects.toThrow()
        }
      ), { numRuns: 10 })
    })

    it('should handle network timeouts and connection issues', () => {
      fc.assert(fc.asyncProperty(
        fc.constantFrom('NetworkError', 'TimeoutError', 'ConnectionError'),
        async (errorType) => {
          const networkError = new Error(errorType)
          networkError.name = errorType
          
          mockFetch.mockRejectedValueOnce(networkError)

          await expect(apiClient.getAllPrototypes()).rejects.toThrow(errorType)
        }
      ), { numRuns: 10 })
    })

    it('should handle base URL detection consistently', () => {
      fc.assert(fc.property(
        fc.constantFrom('localhost', '127.0.0.1', 'example.com'),
        (hostname) => {
          // Test URL detection logic without accessing private methods
          const client = new SimpleApiClient()
          const baseUrl = client.getBaseUrl()
          
          expect(typeof baseUrl).toBe('string')
          expect(baseUrl).toMatch(/^https?:\/\//)
          expect(baseUrl.length).toBeGreaterThan(10)
        }
      ), { numRuns: 10 })
    })
  })

  describe('Authentication Token Handling', () => {
    it('should handle various token formats correctly', () => {
      fc.assert(fc.asyncProperty(
        fc.string({ minLength: 10, maxLength: 200 }),
        async (token) => {
          const tokenProvider = jest.fn().mockResolvedValue(token)
          apiClient.setTokenProvider(tokenProvider)
          
          mockFetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.resolve([])
          })

          await apiClient.getAllPrototypes()
          
          expect(mockFetch).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({
              headers: expect.objectContaining({
                'Authorization': `Bearer ${token}`
              })
            })
          )
        }
      ), { numRuns: 10 })
    })

    it('should handle token provider edge cases', () => {
      fc.assert(fc.asyncProperty(
        fc.constantFrom(null, undefined, '', 0, false),
        async (invalidToken) => {
          const tokenProvider = jest.fn().mockResolvedValue(invalidToken)
          apiClient.setTokenProvider(tokenProvider)
          
          mockFetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.resolve([])
          })

          await apiClient.getAllPrototypes()
          
          // Should make request without auth header when token is falsy
          const lastCall = mockFetch.mock.calls[mockFetch.mock.calls.length - 1]
          const headers = lastCall[1]?.headers || {}
          
          expect(headers.Authorization).toBeUndefined()
        }
      ), { numRuns: 10 })
    })
  })
})