// Mock implementation of Clerk's Next.js hooks and components
import * as React from 'react'

// Default mock auth state - can be overridden in tests
let mockAuthState = {
  isLoaded: true,
  isSignedIn: false,
  userId: null,
  getToken: jest.fn(() => Promise.resolve(null)),
}

// Mock useAuth hook
export const useAuth = jest.fn(() => mockAuthState)

// Mock auth helper for server components  
export const auth = jest.fn(() => Promise.resolve({ userId: null }))

// Mock components - just render children or buttons
export const SignedIn = jest.fn(({ children }) => 
  mockAuthState.isSignedIn ? children : null
)

export const SignedOut = jest.fn(({ children }) => 
  !mockAuthState.isSignedIn ? children : null
)

export const SignInButton = jest.fn(({ children, mode, ...props }) => {
  return React.createElement('button', { 'data-testid': 'sign-in-button', ...props }, children || 'Sign In')
})

export const SignUpButton = jest.fn(({ children, mode, ...props }) => {
  return React.createElement('button', { 'data-testid': 'sign-up-button', ...props }, children || 'Sign Up')
})

export const UserButton = jest.fn((props) => {
  return React.createElement('button', { 'data-testid': 'user-button', ...props }, 'User Menu')
})

export const ClerkProvider = jest.fn(({ children }) => children)

// Test helper to set auth state
export const __setMockAuthState = (newState: Partial<typeof mockAuthState>) => {
  mockAuthState = { ...mockAuthState, ...newState }
  useAuth.mockReturnValue(mockAuthState)
  auth.mockResolvedValue({ userId: newState.userId || null })
}

// Test helper to reset to default state
export const __resetMockAuth = () => {
  mockAuthState = {
    isLoaded: true,
    isSignedIn: false,
    userId: null,
    getToken: jest.fn(() => Promise.resolve(null)),
  }
  useAuth.mockReturnValue(mockAuthState)
  auth.mockResolvedValue({ userId: null })
}