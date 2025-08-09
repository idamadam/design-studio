import type { Database } from 'better-sqlite3'

// Test data factories to avoid hard-coded test data coupling

export const createMockPrototype = (overrides: any = {}) => ({
  id: 'test-prototype-1',
  title: 'Test Prototype',
  description: 'A test prototype for testing purposes',
  current_version_id: 'version-1',
  version_count: 1,
  version_ids: '["version-1"]',
  files_json: '{"component.tsx": "export default function Test() { return <div>Test</div> }"}',
  compiled_css: '.test { color: red; }',
  compiled_js: 'export default function Test() { return React.createElement("div", null, "Test") }',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  last_modified: '2024-01-01T00:00:00Z',
  last_prompt: 'Create a test component',
  ...overrides,
})

export const createMockVersion = (overrides: any = {}) => ({
  id: 'version-1',
  prototype_id: 'test-prototype-1',
  version_number: 1,
  prompt: 'Create a test component',
  files_json: '{"component.tsx": "export default function Test() { return <div>Test</div> }"}',
  compiled_css: '.test { color: red; }',
  compiled_js: 'export default function Test() { return React.createElement("div", null, "Test") }',
  created_at: '2024-01-01T00:00:00Z',
  is_current: 1,
  ...overrides,
})

export const createTestDatabase = (): Database => {
  const Database = require('better-sqlite3')
  const db = new Database(':memory:')
  
  // Create tables
  db.exec(`
    CREATE TABLE prototypes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      current_version_id TEXT,
      version_count INTEGER DEFAULT 1,
      version_ids TEXT DEFAULT '[]',
      files_json TEXT DEFAULT '{}',
      compiled_css TEXT DEFAULT '',
      compiled_js TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_modified TEXT DEFAULT CURRENT_TIMESTAMP,
      last_prompt TEXT
    );

    CREATE TABLE versions (
      id TEXT PRIMARY KEY,
      prototype_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      prompt TEXT NOT NULL,
      files_json TEXT DEFAULT '{}',
      compiled_css TEXT DEFAULT '',
      compiled_js TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      is_current INTEGER DEFAULT 0,
      FOREIGN KEY (prototype_id) REFERENCES prototypes (id) ON DELETE CASCADE
    );
  `)
  
  return db
}

export const seedTestData = (db: Database) => {
  const prototype = createMockPrototype()
  const version = createMockVersion()
  
  db.prepare(`
    INSERT INTO prototypes (
      id, title, description, current_version_id, version_count, version_ids,
      files_json, compiled_css, compiled_js, created_at, updated_at, 
      last_modified, last_prompt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    prototype.id, prototype.title, prototype.description,
    prototype.current_version_id, prototype.version_count, prototype.version_ids,
    prototype.files_json, prototype.compiled_css, prototype.compiled_js,
    prototype.created_at, prototype.updated_at, prototype.last_modified,
    prototype.last_prompt
  )
  
  db.prepare(`
    INSERT INTO versions (
      id, prototype_id, version_number, prompt, files_json,
      compiled_css, compiled_js, created_at, is_current
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    version.id, version.prototype_id, version.version_number, version.prompt,
    version.files_json, version.compiled_css, version.compiled_js,
    version.created_at, version.is_current
  )
  
  return { prototype, version }
}

// Mock Express request/response objects
export const createMockRequest = (overrides: any = {}) => ({
  params: {},
  query: {},
  body: {},
  headers: {},
  method: 'GET',
  url: '/',
  ...overrides,
})

export const createMockResponse = () => {
  const res: any = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
    end: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
  }
  return res
}

// Mock WebSocket
export const createMockWebSocket = () => ({
  send: jest.fn(),
  close: jest.fn(),
  readyState: 1, // WebSocket.OPEN
  on: jest.fn(),
  off: jest.fn(),
})