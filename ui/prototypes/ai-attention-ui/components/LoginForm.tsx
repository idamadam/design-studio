'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { WithAIAttention } from './WithAIAttention';
import { AIFocusState } from './AIFocusProvider';

export function LoginForm() {
  return (
    <WithAIAttention id="LoginForm">
      {(state: AIFocusState) => {
        // Initial state: plain gray styling
        if (state.status === 'initial') {
          return (
            <Card className="w-full max-w-md bg-gray-50 border-gray-200">
              <CardHeader>
                <CardTitle className="text-gray-700">Sign In</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-gray-600">Email</Label>
                  <Input 
                    id="email" 
                    type="email" 
                    placeholder="Enter your email"
                    className="border-gray-300 bg-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-gray-600">Password</Label>
                  <Input 
                    id="password" 
                    type="password" 
                    placeholder="Enter your password"
                    className="border-gray-300 bg-white"
                  />
                </div>
                <Button className="w-full bg-gray-600 hover:bg-gray-700">
                  Sign In
                </Button>
              </CardContent>
            </Card>
          );
        }

        // Modifying state: muted with dashed border
        if (state.status === 'modifying') {
          return (
            <Card className="w-full max-w-md bg-gray-100 border-gray-300 opacity-75">
              <CardHeader>
                <CardTitle className="text-gray-500">Sign In</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-mod" className="text-gray-400">Email</Label>
                  <Input 
                    id="email-mod" 
                    type="email" 
                    placeholder="Enter your email"
                    className="border-gray-200 bg-gray-50 text-gray-400"
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password-mod" className="text-gray-400">Password</Label>
                  <Input 
                    id="password-mod" 
                    type="password" 
                    placeholder="Enter your password"
                    className="border-gray-200 bg-gray-50 text-gray-400"
                    disabled
                  />
                </div>
                <Button className="w-full bg-gray-400 cursor-not-allowed" disabled>
                  Sign In
                </Button>
              </CardContent>
            </Card>
          );
        }

        // Done state: polished modern design
        return (
          <Card className="w-full max-w-md bg-gradient-to-br from-white to-gray-50 border border-gray-200 shadow-xl rounded-2xl overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-blue-600 to-purple-600 text-white">
              <CardTitle className="text-xl font-semibold">Welcome Back</CardTitle>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="space-y-3">
                <Label htmlFor="email-done" className="text-gray-700 font-medium">Email Address</Label>
                <Input 
                  id="email-done" 
                  type="email" 
                  placeholder="your@email.com"
                  className="border-2 border-gray-200 rounded-xl bg-white/80 backdrop-blur-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all duration-200 hover:border-gray-300"
                />
              </div>
              <div className="space-y-3">
                <Label htmlFor="password-done" className="text-gray-700 font-medium">Password</Label>
                <Input 
                  id="password-done" 
                  type="password" 
                  placeholder="••••••••"
                  className="border-2 border-gray-200 rounded-xl bg-white/80 backdrop-blur-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all duration-200 hover:border-gray-300"
                />
              </div>
              <Button className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-3 rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-[1.02]">
                Sign In
              </Button>
              <div className="text-center">
                <a href="#" className="text-sm text-blue-600 hover:text-blue-800 transition-colors">
                  Forgot your password?
                </a>
              </div>
            </CardContent>
          </Card>
        );
      }}
    </WithAIAttention>
  );
}