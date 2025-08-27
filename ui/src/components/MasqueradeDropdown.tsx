"use client";

import React, { useEffect, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import { ChevronDown, User, UserCheck } from 'lucide-react';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Badge } from './ui/badge';
import { apiClient, UserInfo } from '../lib/simple-api-client';
import { useMasqueradeContext } from './MasqueradeProvider';

interface MasqueradeDropdownProps {
  onMasqueradeChange?: (userId: string | null) => void;
}

export default function MasqueradeDropdown({ onMasqueradeChange }: MasqueradeDropdownProps) {
  const { userId: currentUserId, getToken } = useAuth();
  const masqueradeContext = useMasqueradeContext();
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [masqueradeUserId, setMasqueradeUserId] = useState<string | null>(() => {
    // Initialize from localStorage
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('masquerade_user_id');
      return saved && saved !== 'null' ? saved : null;
    }
    return null;
  });

  useEffect(() => {
    const checkAdminAndLoadUsers = async () => {
      try {
        setLoading(true);
        
        // Set up API client token
        const token = await getToken();
        if (token) {
          apiClient.setTokenProvider(getToken);
          
          // Try to fetch users - if successful, user is admin
          const usersList = await apiClient.getAllUsers();
          setUsers(usersList);
          setIsAdmin(true);
        }
      } catch (error) {
        // If fetch fails with 403, user is not admin
        if (error instanceof Error && error.message.includes('Admin access required')) {
          setIsAdmin(false);
        } else {
          console.error('Error checking admin status:', error);
        }
      } finally {
        setLoading(false);
      }
    };

    if (currentUserId) {
      checkAdminAndLoadUsers();
    }
  }, [currentUserId, getToken]);

  // Ensure API client masquerade state matches component state on load
  useEffect(() => {
    if (masqueradeUserId && apiClient.getMasqueradeUser() !== masqueradeUserId) {
      apiClient.setMasqueradeUser(masqueradeUserId);
    }
  }, [masqueradeUserId]);

  const handleMasquerade = (userId: string | null) => {
    console.log(`🎭 MasqueradeDropdown: Switching to user: ${userId}`);
    console.log(`🎭 Current user: ${currentUserId}`);
    
    setMasqueradeUserId(userId);
    apiClient.setMasqueradeUser(userId);
    
    // Call the context handler (which will refresh the page)
    masqueradeContext.onMasqueradeChange(userId);
    
    // Also call the prop handler if provided (for backward compatibility)
    onMasqueradeChange?.(userId);
  };

  const formatUserId = (userId: string) => {
    // Show first 8 characters of user ID
    return userId.length > 8 ? `${userId.substring(0, 8)}...` : userId;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  // Don't render if not admin
  if (!isAdmin) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant={masqueradeUserId ? "secondary" : "ghost"} 
          size="sm" 
          className="flex items-center space-x-2"
          disabled={loading}
        >
          {masqueradeUserId ? <UserCheck className="h-4 w-4" /> : <User className="h-4 w-4" />}
          <span className="hidden md:inline">
            {masqueradeUserId ? `Viewing as ${formatUserId(masqueradeUserId)}` : 'Admin'}
          </span>
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="flex items-center justify-between">
          Admin Masquerade
          {masqueradeUserId && (
            <Badge variant="outline" className="text-xs">
              Active
            </Badge>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        {masqueradeUserId && (
          <>
            <DropdownMenuItem 
              onClick={() => handleMasquerade(null)}
              className="text-blue-600"
            >
              <User className="mr-2 h-4 w-4" />
              Return to your view
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        
        {loading ? (
          <DropdownMenuItem disabled>
            Loading users...
          </DropdownMenuItem>
        ) : (
          users.map((user) => (
            <DropdownMenuItem 
              key={user.user_id}
              onClick={() => handleMasquerade(user.user_id)}
              className={masqueradeUserId === user.user_id ? 'bg-accent' : ''}
            >
              <div className="flex flex-col w-full">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm">
                    {formatUserId(user.user_id)}
                  </span>
                  {masqueradeUserId === user.user_id && (
                    <UserCheck className="h-4 w-4 text-blue-600" />
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {user.prototype_count} prototypes • Last: {formatDate(user.last_activity)}
                </div>
              </div>
            </DropdownMenuItem>
          ))
        )}
        
        {!loading && users.length === 0 && (
          <DropdownMenuItem disabled>
            No users found
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}