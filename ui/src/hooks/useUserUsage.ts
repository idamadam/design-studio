"use client";

import { useState, useEffect } from 'react';
import { useAuth } from '@clerk/nextjs';

interface UserUsage {
  totalSpentToday: number;
  totalSpentMonth: number;
}

export function useUserUsage() {
  const [usage, setUsage] = useState<UserUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const { getToken } = useAuth();

  useEffect(() => {
    async function fetchUsage() {
      try {
        const token = await getToken();
        if (!token) return;

        const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';
        const response = await fetch(`${backendUrl}/api/user/usage`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        if (response.ok) {
          const data = await response.json();
          setUsage(data);
        }
      } catch (error) {
        console.error('Failed to fetch user usage:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchUsage();
  }, [getToken]);

  return { usage, loading };
}