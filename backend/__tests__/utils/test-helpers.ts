import { Database } from 'better-sqlite3'
import { createTestDatabase } from './test-factories'

// Global test database instance
let testDb: Database | null = null

export const getTestDatabase = (): Database => {
  if (!testDb) {
    testDb = createTestDatabase()
  }
  return testDb
}

export const clearTestDatabase = (db: Database) => {
  // Clear all tables
  try { db.exec('DELETE FROM versions') } catch { /* table may not exist */ }
  db.exec('DELETE FROM prototypes')
}

export const closeTestDatabase = () => {
  if (testDb) {
    testDb.close()
    testDb = null
  }
}

// Test isolation helpers
export const withTestDatabase = (testFn: (db: Database) => void | Promise<void>) => {
  return async () => {
    const db = createTestDatabase()
    try {
      await testFn(db)
    } finally {
      db.close()
    }
  }
}

// Mock environment variables
export const mockEnvVars = (vars: Record<string, string>) => {
  const originalEnv = process.env
  beforeEach(() => {
    process.env = { ...originalEnv, ...vars }
  })
  afterEach(() => {
    process.env = originalEnv
  })
}

// Async test helpers
export const waitFor = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

export const mockTimers = () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.runOnlyPendingTimers()
    jest.useRealTimers()
  })
}