'use client';

import { useAuth } from '@clerk/nextjs';
import { useEffect } from 'react';
import { apiClient } from '@/lib/simple-api-client';

/**
 * Component that sets up the API client with authentication tokens
 * This should wrap the authenticated parts of your app
 */
export default function AuthenticatedApiProvider({ children }: { children: React.ReactNode }) {
  const { getToken } = useAuth();

  useEffect(() => {
    // Set up the token provider for the API client
    apiClient.setTokenProvider(async () => {
      try {
        // Get the JWT token from Clerk
        const token = await getToken();
        return token;
      } catch (error) {
        console.error('Failed to get authentication token:', error);
        return null;
      }
    });
  }, [getToken]);

  return <>{children}</>;
}