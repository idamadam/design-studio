import type { PrototypeData, VersionMetadata } from '@/lib/simple-api-client'

// Test data factories to avoid hard-coded test data coupling

export const createMockPrototype = (overrides: Partial<PrototypeData> = {}): PrototypeData => ({
  id: 'test-prototype-1',
  title: 'Test Prototype',
  description: 'A test prototype for testing purposes',
  current_version_id: 'version-1',
  version_count: 1,
  version_ids: '["version-1"]',
  files_json: '{"component.tsx": "export default function Test() { return <div>Test</div> }"}',
  files: { 'component.tsx': 'export default function Test() { return <div>Test</div> }' },
  compiled_css: '.test { color: red; }',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  last_modified: '2024-01-01T00:00:00Z',
  last_prompt: 'Create a test component',
  ...overrides,
})

export const createMockPrototypeList = (count: number = 2): PrototypeData[] => 
  Array.from({ length: count }, (_, i) => createMockPrototype({
    id: `test-prototype-${i + 1}`,
    title: `Test Prototype ${i + 1}`,
    current_version_id: `version-${i + 1}`,
  }))

export const createMockVersion = (overrides: Partial<VersionMetadata> = {}): VersionMetadata => ({
  id: 'version-1',
  version_number: 1,
  prompt: 'Create a test component',
  created_at: '2024-01-01T00:00:00Z',
  is_current: true,
  ...overrides,
})

export const createMockHealthResponse = () => ({
  status: 'ok' as const,
  timestamp: new Date().toISOString(),
})

// Auth state factories
export const createMockAuthState = (overrides: any = {}) => ({
  isLoaded: true,
  isSignedIn: true,
  userId: 'test-user-id',
  getToken: jest.fn().mockResolvedValue('test-token'),
  ...overrides,
})

// Error response factories
export const createMockErrorResponse = (status: number, message: string) => ({
  ok: false,
  status,
  statusText: message,
  json: () => Promise.resolve({ error: message }),
})

export const createMockSuccessResponse = <T>(data: T) => ({
  ok: true,
  status: 200,
  statusText: 'OK',
  json: () => Promise.resolve(data),
})