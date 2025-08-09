import { http, HttpResponse } from 'msw'

// Mock API responses
const mockPrototypes = [
  {
    id: '1',
    title: 'Test Prototype 1',
    description: 'A test prototype',
    current_version_id: 'v1',
    version_count: 1,
    version_ids: '["v1"]',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '2', 
    title: 'Test Prototype 2',
    description: 'Another test prototype',
    current_version_id: 'v2',
    version_count: 1,
    version_ids: '["v2"]',
    created_at: '2024-01-02T00:00:00Z',
    updated_at: '2024-01-02T00:00:00Z',
  },
]

export const handlers = [
  // Health check endpoint
  http.get('*/health', () => {
    return HttpResponse.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
    })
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

// Error handlers for testing different scenarios
export const errorHandlers = {
  networkError: http.get('*/api/prototypes', () => {
    return HttpResponse.error()
  }),
  
  serverError: http.get('*/api/prototypes', () => {
    return new HttpResponse(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500 }
    )
  }),
  
  authError: http.get('*/api/prototypes', () => {
    return new HttpResponse(
      JSON.stringify({ error: 'Authentication required' }),
      { status: 401 }
    )
  }),
}