/** @type {import('jest').Config} */
const config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testPathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/dist/',
  ],
  collectCoverageFrom: [
    '**/*.{js,ts}',
    '!**/*.d.ts',
    '!**/node_modules/**',
    '!**/dist/**',
    '!jest.config.js',
    '!jest.setup.js',
    '!**/__tests__/utils/**', // Ignore utility files
  ],
  testMatch: [
    '<rootDir>/__tests__/**/*.test.{js,ts}',
    '<rootDir>/__tests__/**/*.spec.{js,ts}',
    '<rootDir>/**/__tests__/**/*.test.{js,ts}',
    '<rootDir>/**/__tests__/**/*.spec.{js,ts}',
    '<rootDir>/**/*.{test,spec}.{js,ts}',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  maxWorkers: 1, // SQLite database requires sequential execution
  testTimeout: 10000,
}

module.exports = config