// Reusable API mocking utilities for consistent test setup

export class ApiMockBuilder {
  private mockFetch: jest.SpyInstance

  constructor(mockFetch: jest.SpyInstance) {
    this.mockFetch = mockFetch
  }

  // Success response builders
  success<T>(data: T) {
    this.mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue(data),
    })
    return this
  }

  // Error response builders
  notFound(message: string = 'Not found') {
    this.mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: jest.fn().mockResolvedValue({ error: message }),
    })
    return this
  }

  unauthorized(message: string = 'Unauthorized') {
    this.mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: jest.fn().mockResolvedValue({ error: message }),
    })
    return this
  }

  serverError(message: string = 'Internal server error') {
    this.mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: jest.fn().mockResolvedValue({ error: message }),
    })
    return this
  }

  networkError(message: string = 'Network error') {
    this.mockFetch.mockRejectedValueOnce(new Error(message))
    return this
  }

  timeout() {
    this.mockFetch.mockImplementationOnce(
      () => new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Request timeout')), 100)
      )
    )
    return this
  }

  // Chain multiple responses for retry testing
  then() {
    return new ApiMockBuilder(this.mockFetch)
  }
}

// Helper function to create mock builder
export const mockApi = (mockFetch: jest.SpyInstance) => new ApiMockBuilder(mockFetch)

// Common auth header expectations
export const expectAuthHeader = (mockFetch: jest.SpyInstance, token: string = 'test-token') => {
  expect(mockFetch).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({
      headers: expect.objectContaining({
        'Authorization': `Bearer ${token}`
      })
    })
  )
}

export const expectNoAuthHeader = (mockFetch: jest.SpyInstance) => {
  expect(mockFetch).toHaveBeenCalledWith(
    expect.any(String),
    expect.not.objectContaining({
      headers: expect.objectContaining({
        'Authorization': expect.any(String)
      })
    })
  )
}