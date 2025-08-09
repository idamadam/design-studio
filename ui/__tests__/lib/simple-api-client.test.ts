import { SimpleApiClient } from '@/lib/simple-api-client'

// Mock fetch globally
const mockFetch = jest.fn()
global.fetch = mockFetch as any

describe('SimpleApiClient', () => {
  let apiClient: SimpleApiClient

  beforeEach(() => {
    // Reset environment variables
    delete process.env.NEXT_PUBLIC_API_URL
    // Reset fetch mock
    mockFetch.mockClear()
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
      // @ts-ignore
      delete global.window
      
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
      const mockPrototypes = [
        { id: '1', title: 'Test Prototype 1' },
        { id: '2', title: 'Test Prototype 2' }
      ]
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockPrototypes)
      })

      const prototypes = await apiClient.getAllPrototypes()
      
      expect(Array.isArray(prototypes)).toBe(true)
      expect(prototypes).toHaveLength(2)
      expect(prototypes[0]).toHaveProperty('id', '1')
      expect(prototypes[0]).toHaveProperty('title', 'Test Prototype 1')
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/prototypes'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-token'
          })
        })
      )
    })

    test('should throw error when getting prototypes without auth', async () => {
      // Remove token provider
      apiClient.setTokenProvider(null)
      
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: 'Unauthorized'
      })
      
      await expect(apiClient.getAllPrototypes()).rejects.toThrow('HTTP 401: Unauthorized')
    })

    test('should get single prototype', async () => {
      const mockPrototype = { id: '1', title: 'Test Prototype 1' }
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockPrototype)
      })

      const prototype = await apiClient.getPrototype('1')
      
      expect(prototype).toHaveProperty('id', '1')
      expect(prototype).toHaveProperty('title', 'Test Prototype 1')
    })

    test('should throw error for non-existent prototype', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found'
      })

      await expect(apiClient.getPrototype('999')).rejects.toThrow('Prototype not found')
    })

    test('should perform health check', async () => {
      const mockHealth = { status: 'ok', timestamp: '2024-01-01T00:00:00Z' }
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockHealth)
      })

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
      // Mock a network error followed by success
      mockFetch
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([]),
        })

      const result = await apiClient.getAllPrototypes()
      
      expect(mockFetch).toHaveBeenCalledTimes(2) // Initial call + 1 retry
      expect(result).toEqual([])
    })

    test('should not retry on 4xx errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      })

      await expect(apiClient.getPrototype('999')).rejects.toThrow('Prototype not found')
      
      expect(mockFetch).toHaveBeenCalledTimes(1) // No retry for 4xx
    })
  })
})