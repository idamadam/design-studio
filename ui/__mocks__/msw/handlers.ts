import { http, HttpResponse, delay } from 'msw'
import { createMockPrototype, createMockPrototypeList, createMockHealthResponse } from '../../__tests__/utils/test-factories'

// Use factory functions for consistent test data
const mockPrototypes = createMockPrototypeList(2)

export const handlers = [
  // Health check endpoint
  http.get('*/health', () => {
    return HttpResponse.json(createMockHealthResponse())
  }),

  // Get all prototypes
  http.get('*/api/prototypes', ({ request }) => {
    const authHeader = request.headers.get('Authorization')
    
    // Simulate 401 if no auth token
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new HttpResponse(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401 }
      )
    }

    return HttpResponse.json(mockPrototypes)
  }),

  // Get single prototype
  http.get('*/api/prototypes/:id', ({ params, request }) => {
    const authHeader = request.headers.get('Authorization')
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new HttpResponse(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401 }
      )
    }

    const prototype = mockPrototypes.find(p => p.id === params.id)
    if (!prototype) {
      return new HttpResponse(
        JSON.stringify({ error: 'Prototype not found' }),
        { status: 404 }
      )
    }

    return HttpResponse.json(prototype)
  }),

  // Prototype creation - WebSocket would be harder to mock, so we'll handle this separately
  // For now, just mock the HTTP fallback if needed
]

// Comprehensive error handlers for testing different scenarios
export const errorHandlers = {
  // Network connectivity issues
  networkError: http.get('*/api/*', () => HttpResponse.error()),
  
  // Server errors
  serverError: http.get('*/api/*', () => new HttpResponse(
    JSON.stringify({ error: 'Internal server error' }),
    { status: 500 }
  )),
  
  badGateway: http.get('*/api/*', () => new HttpResponse(
    JSON.stringify({ error: 'Bad gateway' }),
    { status: 502 }
  )),
  
  serviceUnavailable: http.get('*/api/*', () => new HttpResponse(
    JSON.stringify({ error: 'Service unavailable' }),
    { status: 503 }
  )),
  
  // Authentication/Authorization errors
  authError: http.get('*/api/*', () => new HttpResponse(
    JSON.stringify({ error: 'Authentication required' }),
    { status: 401 }
  )),
  
  forbidden: http.get('*/api/*', () => new HttpResponse(
    JSON.stringify({ error: 'Forbidden' }),
    { status: 403 }
  )),
  
  // Request errors
  badRequest: http.get('*/api/*', () => new HttpResponse(
    JSON.stringify({ error: 'Bad request' }),
    { status: 400 }
  )),
  
  notFound: http.get('*/api/*', () => new HttpResponse(
    JSON.stringify({ error: 'Not found' }),
    { status: 404 }
  )),
  
  // Timeout simulation
  timeout: http.get('*/api/*', async () => {
    await delay(30000) // 30 second delay to trigger timeout
    return HttpResponse.json({ data: 'delayed response' })
  }),
  
  // Slow response simulation
  slowResponse: http.get('*/api/*', async () => {
    await delay(2000) // 2 second delay
    return HttpResponse.json(mockPrototypes)
  }),
  
  // Token refresh scenarios
  expiredToken: http.get('*/api/*', ({ request }) => {
    const authHeader = request.headers.get('Authorization')
    if (authHeader === 'Bearer expired-token') {
      return new HttpResponse(
        JSON.stringify({ error: 'Token expired' }),
        { status: 401 }
      )
    }
    return HttpResponse.json(mockPrototypes)
  }),
  
  // Rate limiting
  rateLimited: http.get('*/api/*', () => new HttpResponse(
    JSON.stringify({ error: 'Too many requests' }),
    { status: 429, headers: { 'Retry-After': '60' } }
  )),
}