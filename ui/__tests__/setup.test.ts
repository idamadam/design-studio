// Jest setup verification with meaningful checks
describe('Test Environment Setup', () => {
  test('should have test environment configured', () => {
    expect(process.env.NODE_ENV).toBe('test')
  })

  test('should have jsdom environment available', () => {
    expect(typeof window).toBe('object')
    expect(typeof document).toBe('object')
  })

  test('should have testing library matchers available', () => {
    const element = document.createElement('div')
    element.textContent = 'test'
    expect(element).toHaveTextContent('test')
  })

  test('should have fetch polyfill available for API mocking', () => {
    // This test ensures fetch is available for jest.spyOn
    expect(global.fetch).toBeDefined()
    expect(typeof global.fetch).toBe('function')
  })
})