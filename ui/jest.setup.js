import '@testing-library/jest-dom'

// Polyfill fetch for tests (required for jest.spyOn to work on fetch)
global.fetch = global.fetch || jest.fn().mockResolvedValue({
  ok: true,
  status: 200,
  json: jest.fn().mockResolvedValue({}),
})

// Note: MSW setup temporarily disabled due to fetch polyfill requirements
// Using direct jest.spyOn mocking in individual tests instead

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
    }
  },
  useSearchParams() {
    return new URLSearchParams()
  },
  useParams() {
    return {}
  },
}))

// Mock Next.js image component
jest.mock('next/image', () => ({
  __esModule: true,
  default: (props) => {
    // eslint-disable-next-line jsx-a11y/alt-text, @next/next/no-img-element
    return <img {...props} />
  },
}))

// Note: window.location mocking moved to specific test files that need it
// Note: Console mocking removed - use in specific tests if needed