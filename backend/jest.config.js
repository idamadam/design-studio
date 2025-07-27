module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.{js,ts}'],
  preset: 'ts-jest',
  collectCoverageFrom: [
    '*.js',
    '*.ts',
    '!server.js', // Skip server.js from coverage (integration tests)
    '!jest.config.js'
  ],
  setupFilesAfterEnv: ['<rootDir>/__tests__/setup.js']
};