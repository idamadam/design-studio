import { SimpleApiClient } from '@/lib/simple-api-client'
import { 
  createMockPrototype, 
  createMockPrototypeList, 
  createMockHealthResponse,
  createMockErrorResponse,
  createMockSuccessResponse
} from '../utils/test-factories'
import { mockApi, expectAuthHeader } from '../utils/api-mocks'

describe('SimpleApiClient', () => {
  let apiClient: SimpleApiClient
  let mockFetch: jest.SpyInstance

  beforeEach(() => {
    // Reset environment variables
    delete process.env.NEXT_PUBLIC_API_URL
    // Setup fetch mock with proper cleanup
    mockFetch = jest.spyOn(global, 'fetch').mockImplementation()
  })

  afterEach(() => {
    // Restore fetch mock after each test
    mockFetch.mockRestore()
  })

  describe('URL Detection', () => {
    test('should use environment variable when set', () => {
      process.env.NEXT_PUBLIC_API_URL = 'https://api.example.com'
      apiClient = new SimpleApiClient()
      
      expect(apiClient.getBaseUrl()).toBe('https://api.example.com')
    })

    test('should fallback to localhost on server-side', () => {
      // Simulate server-side by removing window
      const originalWindow = global.window
      delete (global as any).window
      
      apiClient = new SimpleApiClient()
      expect(apiClient.getBaseUrl()).toBe('http://localhost:3001')
      
      // Restore window
      global.window = originalWindow
    })

    test('should detect browser hostname (default jsdom)', () => {
      // jsdom sets window.location.hostname to 'localhost' by default
      apiClient = new SimpleApiClient()
      
      expect(apiClient.getBaseUrl()).toBe('http://localhost:3001')
    })
  })

  describe('Token Provider', () => {
    beforeEach(() => {
      apiClient = new SimpleApiClient()
    })

    test('should set token provider', async () => {
      const mockTokenProvider = jest.fn().mockResolvedValue('test-token')
      
      apiClient.setTokenProvider(mockTokenProvider)
      
      // Mock a successful response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([])
      })
      
      // Test that token provider is called when making authenticated requests
      await apiClient.getAllPrototypes()
      
      // The token provider should have been called
      expect(mockTokenProvider).toHaveBeenCalled()
    })

    test('should clear token provider when set to null', () => {
      const mockTokenProvider = jest.fn().mockResolvedValue('test-token')
      apiClient.setTokenProvider(mockTokenProvider)
      
      // Clear the token provider
      apiClient.setTokenProvider(null)
      
      // This should work without calling the token provider
      expect(() => apiClient.setTokenProvider(null)).not.toThrow()
    })
  })

  describe('API Calls', () => {
    beforeEach(() => {
      apiClient = new SimpleApiClient()
      // Set up a mock token provider
      apiClient.setTokenProvider(jest.fn().mockResolvedValue('test-token'))
    })

    test('should get all prototypes successfully', async () => {
      const mockPrototypes = createMockPrototypeList(2)
      mockApi(mockFetch).success(mockPrototypes)

      const prototypes = await apiClient.getAllPrototypes()
      
      expect(prototypes).toHaveLength(2)
      expect(prototypes[0]).toHaveProperty('id', 'test-prototype-1')
      expect(prototypes[0]).toHaveProperty('title', 'Test Prototype 1')
      expectAuthHeader(mockFetch)
    })

    test('should throw error when getting prototypes without auth', async () => {
      // Remove token provider
      apiClient.setTokenProvider(null)
      mockApi(mockFetch).unauthorized()
      
      await expect(apiClient.getAllPrototypes()).rejects.toThrow('HTTP 401: Unauthorized')
    })

    test('should get single prototype', async () => {
      const mockPrototype = createMockPrototype({ id: '1', title: 'Test Prototype 1' })
      mockApi(mockFetch).success(mockPrototype)

      const prototype = await apiClient.getPrototype('1')
      
      expect(prototype).toHaveProperty('id', '1')
      expect(prototype).toHaveProperty('title', 'Test Prototype 1')
      expectAuthHeader(mockFetch)
    })

    test('should throw error for non-existent prototype', async () => {
      mockApi(mockFetch).notFound('Prototype not found')

      await expect(apiClient.getPrototype('999')).rejects.toThrow('Prototype not found')
    })

    test('should perform health check', async () => {
      const mockHealth = createMockHealthResponse()
      mockApi(mockFetch).success(mockHealth)

      const health = await apiClient.checkHealth()
      
      expect(health).toHaveProperty('status', 'ok')
      expect(health).toHaveProperty('timestamp')
    })
  })

  describe('Retry Logic', () => {
    beforeEach(() => {
      apiClient = new SimpleApiClient()
      apiClient.setTokenProvider(jest.fn().mockResolvedValue('test-token'))
    })

    test('should retry on network errors', async () => {
      const emptyList: any[] = []
      mockApi(mockFetch).networkError().then().success(emptyList)

      const result = await apiClient.getAllPrototypes()
      
      expect(mockFetch).toHaveBeenCalledTimes(2) // Initial call + 1 retry
      expect(result).toEqual([])
    })

    test('should not retry on 4xx errors', async () => {
      mockApi(mockFetch).notFound('Prototype not found')

      await expect(apiClient.getPrototype('999')).rejects.toThrow('Prototype not found')
      
      expect(mockFetch).toHaveBeenCalledTimes(1) // No retry for 4xx
    })

    test('should retry on 5xx server errors', async () => {
      const prototypes = createMockPrototypeList(1)
      mockApi(mockFetch).serverError().then().success(prototypes)

      const result = await apiClient.getAllPrototypes()
      
      expect(mockFetch).toHaveBeenCalledTimes(2)
      expect(result).toHaveLength(1)
    })

    test('should handle multiple retry failures', async () => {
      mockApi(mockFetch)
        .networkError().then()
        .networkError().then()
        .networkError()

      await expect(apiClient.getAllPrototypes()).rejects.toThrow('Network error')
      
      expect(mockFetch).toHaveBeenCalledTimes(3) // Max retry attempts
    })
  })

  describe('Error Handling', () => {
    beforeEach(() => {
      apiClient = new SimpleApiClient()
      apiClient.setTokenProvider(jest.fn().mockResolvedValue('test-token'))
    })

    test('should handle server errors (500)', async () => {
      // Save the original fetch
      const originalFetch = global.fetch
      
      // Replace with our mock
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: jest.fn().mockResolvedValue({ error: 'Database unavailable' })
      })
      
      const localClient = new SimpleApiClient()
      localClient.setTokenProvider(jest.fn().mockResolvedValue('test-token'))

      await expect(localClient.getAllPrototypes()).rejects.toThrow('HTTP 500: Internal Server Error')
      
      // Restore original fetch
      global.fetch = originalFetch
    })

    test('should handle bad gateway errors (502)', async () => {
      const originalFetch = global.fetch
      
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        json: jest.fn().mockResolvedValue({ error: 'Bad Gateway' })
      })
      
      const localClient = new SimpleApiClient()
      localClient.setTokenProvider(jest.fn().mockResolvedValue('test-token'))

      await expect(localClient.getAllPrototypes()).rejects.toThrow('HTTP 502: Bad Gateway')
      
      global.fetch = originalFetch
    })

    test('should handle service unavailable errors (503)', async () => {
      const originalFetch = global.fetch
      
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        json: jest.fn().mockResolvedValue({ error: 'Service Unavailable' })
      })
      
      const localClient = new SimpleApiClient()
      localClient.setTokenProvider(jest.fn().mockResolvedValue('test-token'))

      await expect(localClient.getAllPrototypes()).rejects.toThrow('HTTP 503: Service Unavailable')
      
      global.fetch = originalFetch
    })

    test('should handle forbidden errors (403)', async () => {
      const originalFetch = global.fetch
      
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        json: jest.fn().mockResolvedValue({ error: 'Forbidden' })
      })
      
      const localClient = new SimpleApiClient()
      localClient.setTokenProvider(jest.fn().mockResolvedValue('test-token'))

      await expect(localClient.getAllPrototypes()).rejects.toThrow('HTTP 403: Forbidden')
      
      global.fetch = originalFetch
    })
  })

  describe('Token Management', () => {
    beforeEach(() => {
      apiClient = new SimpleApiClient()
    })

    test('should handle token provider failures gracefully', async () => {
      const failingTokenProvider = jest.fn().mockRejectedValue(new Error('Token fetch failed'))
      apiClient.setTokenProvider(failingTokenProvider)

      // API client swallows token errors and continues without auth, so mock a success response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue([])
      })

      // Should succeed even when token provider fails (backend handles missing auth)
      const result = await apiClient.getAllPrototypes()
      expect(result).toEqual([])
      expect(failingTokenProvider).toHaveBeenCalled()
    })

    test('should handle null tokens from provider', async () => {
      const nullTokenProvider = jest.fn().mockResolvedValue(null)
      apiClient.setTokenProvider(nullTokenProvider)
      mockApi(mockFetch).success([])

      const result = await apiClient.getAllPrototypes()
      
      // Should make request without auth header
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.not.objectContaining({
          headers: expect.objectContaining({
            'Authorization': expect.any(String)
          })
        })
      )
      expect(result).toEqual([])
    })
  })
})