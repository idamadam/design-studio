import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { act } from 'react'
import AuthenticatedApiProvider, { useAuthReady } from '@/components/AuthenticatedApiProvider'
import { SimpleApiClient } from '@/lib/simple-api-client'
import { __setMockAuthState, __resetMockAuth } from '../../__mocks__/@clerk/nextjs'
import { createMockPrototypeList, createMockAuthState } from '../utils/test-factories'
import { mockApi } from '../utils/api-mocks'

// Test component that uses both auth context and API client
function IntegrationTestComponent({ testApiClient }: { testApiClient: SimpleApiClient }) {
  const { isAuthReady } = useAuthReady()
  const [prototypes, setPrototypes] = React.useState<any[]>([])
  const [error, setError] = React.useState<string>('')

  React.useEffect(() => {
    if (!isAuthReady) return
    
    testApiClient.getAllPrototypes()
      .then(setPrototypes)
      .catch((err) => setError(err.message))
  }, [isAuthReady, testApiClient])

  return (
    <div>
      <span data-testid="auth-status">
        {isAuthReady ? 'ready' : 'not-ready'}
      </span>
      <span data-testid="prototype-count">
        {prototypes.length}
      </span>
      {error && <span data-testid="error">{error}</span>}
    </div>
  )
}

describe('AuthenticatedApiProvider + SimpleApiClient Integration', () => {
  let testApiClient: SimpleApiClient
  let mockFetch: jest.SpyInstance

  beforeEach(() => {
    __resetMockAuth()
    mockFetch = jest.spyOn(global, 'fetch').mockImplementation()
    testApiClient = new SimpleApiClient()
  })

  afterEach(() => {
    mockFetch.mockRestore()
  })

  test('should provide working auth context and API integration when signed in', async () => {
    // Set up authenticated user
    const mockTokenProvider = jest.fn().mockResolvedValue('valid-token')
    __setMockAuthState(createMockAuthState({
      isLoaded: true,
      isSignedIn: true,
      getToken: mockTokenProvider
    }))

    // Set up API client with auth
    testApiClient.setTokenProvider(mockTokenProvider)

    // Mock successful API response
    const mockPrototypes = createMockPrototypeList(3)
    mockApi(mockFetch).success(mockPrototypes)

    render(
      <AuthenticatedApiProvider>
        <IntegrationTestComponent testApiClient={testApiClient} />
      </AuthenticatedApiProvider>
    )

    // Should be auth ready and successfully fetch prototypes
    expect(screen.getByTestId('auth-status')).toHaveTextContent('ready')
    
    await waitFor(() => {
      expect(screen.getByTestId('prototype-count')).toHaveTextContent('3')
    })

    expect(screen.queryByTestId('error')).not.toBeInTheDocument()
  })

  test('should handle auth not ready state', () => {
    __setMockAuthState(createMockAuthState({
      isLoaded: false,
      isSignedIn: false
    }))

    render(
      <AuthenticatedApiProvider>
        <IntegrationTestComponent testApiClient={testApiClient} />
      </AuthenticatedApiProvider>
    )

    expect(screen.getByTestId('auth-status')).toHaveTextContent('not-ready')
    expect(screen.getByTestId('prototype-count')).toHaveTextContent('0')
  })

  test('should handle API authentication errors', async () => {
    const mockTokenProvider = jest.fn().mockResolvedValue('invalid-token')
    __setMockAuthState(createMockAuthState({
      isLoaded: true,
      isSignedIn: true,
      getToken: mockTokenProvider
    }))

    testApiClient.setTokenProvider(mockTokenProvider)
    mockApi(mockFetch).unauthorized('Invalid token')

    render(
      <AuthenticatedApiProvider>
        <IntegrationTestComponent testApiClient={testApiClient} />
      </AuthenticatedApiProvider>
    )

    expect(screen.getByTestId('auth-status')).toHaveTextContent('ready')
    
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('HTTP 401: Unauthorized')
    })

    expect(screen.getByTestId('prototype-count')).toHaveTextContent('0')
  })

  test('should handle token provider failures gracefully', async () => {
    const failingTokenProvider = jest.fn().mockRejectedValue(new Error('Token refresh failed'))
    __setMockAuthState(createMockAuthState({
      isLoaded: true,
      isSignedIn: true,
      getToken: failingTokenProvider
    }))

    testApiClient.setTokenProvider(failingTokenProvider)

    // API client handles token errors gracefully, so mock a response
    mockApi(mockFetch).success([])

    render(
      <AuthenticatedApiProvider>
        <IntegrationTestComponent testApiClient={testApiClient} />
      </AuthenticatedApiProvider>
    )

    expect(screen.getByTestId('auth-status')).toHaveTextContent('ready')
    
    // Since token failure is handled gracefully, should show 0 prototypes (no error)
    await waitFor(() => {
      expect(screen.getByTestId('prototype-count')).toHaveTextContent('0')
    })

    expect(screen.queryByTestId('error')).not.toBeInTheDocument()
  })
})