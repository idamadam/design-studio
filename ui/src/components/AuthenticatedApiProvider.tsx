'use client';

import { useAuth } from '@clerk/nextjs';
import { useEffect, createContext, useContext, useState } from 'react';
import { apiClient } from '@/lib/simple-api-client';

interface AuthContextValue {
  isAuthReady: boolean;
}

const AuthContext = createContext<AuthContextValue>({ 
  isAuthReady: false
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

  useEffect(() => {
    // Wait for auth to be loaded
    if (!isLoaded) return;

    if (isSignedIn) {
      // Set up the token provider for the API client when signed in
      apiClient.setTokenProvider(async () => {
        try {
          const token = await getToken();
          return token;
        } catch (error) {
          console.error('Failed to get authentication token:', error);
          return null;
        }
      });
      // Signal that auth is ready
      setIsAuthReady(true);
    } else {
      // Clear the token provider when signed out
      apiClient.setTokenProvider(null);
      setIsAuthReady(false);
    }
  }, [getToken, isSignedIn, isLoaded]);

  return (
    <AuthContext.Provider value={{ isAuthReady }}>
      {children}
    </AuthContext.Provider>
  );
}