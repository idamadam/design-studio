import React from 'react'
import { render, screen } from '@testing-library/react'
import AuthenticatedApiProvider, { useAuthReady } from '@/components/AuthenticatedApiProvider'
import { __setMockAuthState, __resetMockAuth } from '../../__mocks__/@clerk/nextjs'
import { createMockAuthState } from '../utils/test-factories'

// Test component that uses the auth ready hook
function TestComponent() {
  const { isAuthReady } = useAuthReady()
  
  return (
    <div>
      <span data-testid="auth-status">
        {isAuthReady ? 'ready' : 'not-ready'}
      </span>
    </div>
  )
}

describe('AuthenticatedApiProvider', () => {
  beforeEach(() => {
    __resetMockAuth()
  })

  test('should provide auth ready context', () => {
    render(
      <AuthenticatedApiProvider>
        <TestComponent />
      </AuthenticatedApiProvider>
    )
    
    // Initially should not be ready (default mock state)
    expect(screen.getByTestId('auth-status')).toHaveTextContent('not-ready')
  })

  test('should set auth ready when user is signed in and loaded', () => {
    __setMockAuthState(createMockAuthState({
      isLoaded: true,
      isSignedIn: true,
      userId: 'test-user-id'
    }))

    render(
      <AuthenticatedApiProvider>
        <TestComponent />
      </AuthenticatedApiProvider>
    )
    
    expect(screen.getByTestId('auth-status')).toHaveTextContent('ready')
  })

  test('should not be ready when auth is not loaded', () => {
    __setMockAuthState(createMockAuthState({
      isLoaded: false,
      isSignedIn: false,
      userId: null
    }))

    render(
      <AuthenticatedApiProvider>
        <TestComponent />
      </AuthenticatedApiProvider>
    )
    
    expect(screen.getByTestId('auth-status')).toHaveTextContent('not-ready')
  })

  test('should not be ready when user is not signed in', () => {
    __setMockAuthState(createMockAuthState({
      isLoaded: true,
      isSignedIn: false,
      userId: null
    }))

    render(
      <AuthenticatedApiProvider>
        <TestComponent />
      </AuthenticatedApiProvider>
    )
    
    expect(screen.getByTestId('auth-status')).toHaveTextContent('not-ready')
  })

  test('should provide context to nested components', () => {
    __setMockAuthState(createMockAuthState({
      isLoaded: true,
      isSignedIn: true
    }))

    function NestedComponent() {
      const { isAuthReady } = useAuthReady()
      return <span data-testid="nested-auth">{isAuthReady ? 'nested-ready' : 'nested-not-ready'}</span>
    }

    render(
      <AuthenticatedApiProvider>
        <TestComponent />
        <NestedComponent />
      </AuthenticatedApiProvider>
    )
    
    expect(screen.getByTestId('auth-status')).toHaveTextContent('ready')
    expect(screen.getByTestId('nested-auth')).toHaveTextContent('nested-ready')
  })
})