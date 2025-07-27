// Test setup - runs before all tests
process.env.NODE_ENV = 'test';

// Suppress console.log during tests unless DEBUG is set
if (!process.env.DEBUG) {
  global.console = {
    ...console,
    log: jest.fn(),
    error: console.error,
    warn: console.warn,
    info: console.info,
    debug: console.debug,
  };
}