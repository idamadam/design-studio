// Global test setup for backend tests
process.env.NODE_ENV = 'test'
process.env.DATABASE_PATH = ':memory:' // Use in-memory database for tests