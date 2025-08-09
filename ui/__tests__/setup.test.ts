// Basic test to verify Jest setup is working
describe('Test Setup', () => {
  test('Jest is working', () => {
    expect(1 + 1).toBe(2)
  })

  test('Environment is set up correctly', () => {
    expect(process.env.NODE_ENV).toBe('test')
  })
})