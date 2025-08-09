'use client';

import { useAuth } from '@clerk/nextjs';
import { useEffect, createContext, useContext, useState } from 'react';
import { apiClient } from '@/lib/simple-api-client';

interface AuthContextValue {
  isAuthReady: boolean;
  authError: string | null;
}

const AuthContext = createContext<AuthContextValue>({ 
  isAuthReady: false,
  authError: null 
});

export function useAuthReady() {
  return useContext(AuthContext);
}

/**
 * Component that sets up the API client with authentication tokens
 * This should wrap the authenticated parts of your app
 */
export default function AuthenticatedApiProvider({ children }: { children: React.ReactNode }) {
  const { getToken, isSignedIn, isLoaded } = useAuth();
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    // Wait for auth to be loaded
    if (!isLoaded) return;

    if (isSignedIn) {
      try {
        // Set up the token provider for the API client when signed in
        apiClient.setTokenProvider(async () => {
          try {
            // Get the JWT token from Clerk
            const token = await getToken();
            return token;
          } catch (error) {
            console.error('Failed to get authentication token:', error);
            setAuthError('Failed to set up authentication');
            return null;
          }
        });
        // Signal that auth is ready
        setIsAuthReady(true);
        setAuthError(null);
      } catch (error) {
        console.error('Failed to set up auth provider:', error);
        setAuthError('Failed to initialize authentication');
        setIsAuthReady(false);
      }
    } else {
      // Clear the token provider when signed out
      apiClient.setTokenProvider(null);
      setIsAuthReady(false);
      setAuthError(null);
    }
  }, [getToken, isSignedIn, isLoaded]);

  return (
    <AuthContext.Provider value={{ isAuthReady, authError }}>
      {children}
    </AuthContext.Provider>
  );
}