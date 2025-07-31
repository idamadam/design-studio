'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { WithAIAttention } from './WithAIAttention';
import { AIFocusState } from './AIFocusProvider';
import { Eye, EyeOff, Mail, Lock, ArrowRight, Check } from 'lucide-react';

export function ModernLoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  return (
    <WithAIAttention id="ModernLoginForm">
      {(state: AIFocusState) => {
        // Initial state: Clean, modern baseline design
        if (state.status === 'initial') {
          return (
            <Card className="w-full max-w-md bg-white/90 backdrop-blur-sm border-slate-200/60 shadow-lg hover:shadow-xl transition-all duration-500 ease-out rounded-2xl overflow-hidden">
              <CardHeader className="pb-6 pt-8 px-8">
                <div className="space-y-3">
                  <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">Welcome back</h2>
                  <p className="text-sm text-slate-600 font-light leading-relaxed">
                    Sign in to your account to continue
                  </p>
                </div>
              </CardHeader>
              <CardContent className="px-8 pb-8 space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label 
                      htmlFor="email" 
                      className="text-sm font-medium text-slate-700 flex items-center gap-2"
                    >
                      <Mail className="w-4 h-4 text-slate-400" />
                      Email address
                    </Label>
                    <Input 
                      id="email" 
                      type="email" 
                      placeholder="your@email.com"
                      className={`border-slate-200 bg-slate-50/50 rounded-xl h-12 px-4 text-slate-900 placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100/60 transition-all duration-200 hover:border-slate-300 ${focusedField === 'email' ? 'border-blue-400 ring-4 ring-blue-100/60' : ''}`}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label 
                      htmlFor="password" 
                      className="text-sm font-medium text-slate-700 flex items-center gap-2"
                    >
                      <Lock className="w-4 h-4 text-slate-400" />
                      Password
                    </Label>
                    <div className="relative">
                      <Input 
                        id="password" 
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        className={`border-slate-200 bg-slate-50/50 rounded-xl h-12 px-4 pr-12 text-slate-900 placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100/60 transition-all duration-200 hover:border-slate-300 ${focusedField === 'password' ? 'border-blue-400 ring-4 ring-blue-100/60' : ''}`}
                        onFocus={() => setFocusedField('password')}
                        onBlur={() => setFocusedField(null)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors duration-200"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                </div>
                
                <Button className="w-full bg-slate-900 hover:bg-slate-800 text-white font-medium py-3 h-12 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-[1.01] group">
                  <span>Sign in</span>
                  <ArrowRight className="w-4 h-4 ml-2 transition-transform duration-200 group-hover:translate-x-1" />
                </Button>
                
                <div className="text-center">
                  <a href="#" className="text-sm text-blue-600 hover:text-blue-700 transition-colors duration-200 font-medium">
                    Forgot your password?
                  </a>
                </div>
              </CardContent>
            </Card>
          );
        }

        // Modifying state: Sophisticated loading and analysis state
        if (state.status === 'modifying') {
          return (
            <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm border-blue-200/60 shadow-xl rounded-2xl overflow-hidden relative">
              {/* Animated border gradient */}
              <div className="absolute inset-0 bg-gradient-to-r from-blue-400/20 via-violet-400/20 to-blue-400/20 rounded-2xl animate-pulse" />
              <div className="absolute inset-[1px] bg-white/95 backdrop-blur-sm rounded-2xl" />
              
              <div className="relative">
                <CardHeader className="pb-6 pt-8 px-8">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                      <h2 className="text-2xl font-semibold text-slate-600 tracking-tight">Analyzing Design...</h2>
                    </div>
                    <p className="text-sm text-slate-500 font-light leading-relaxed">
                      Applying modern UX principles
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="px-8 pb-8 space-y-6 opacity-75">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="h-4 bg-slate-200 rounded animate-pulse w-24" />
                      <div className="h-12 bg-slate-100 rounded-xl border-2 border-dashed border-slate-300" />
                    </div>
                    <div className="space-y-2">
                      <div className="h-4 bg-slate-200 rounded animate-pulse w-20" />
                      <div className="h-12 bg-slate-100 rounded-xl border-2 border-dashed border-slate-300" />
                    </div>
                  </div>
                  
                  <div className="h-12 bg-slate-200 rounded-xl animate-pulse" />
                  
                  <div className="text-center">
                    <div className="h-4 bg-slate-200 rounded animate-pulse w-32 mx-auto" />
                  </div>
                </CardContent>
              </div>
            </Card>
          );
        }

        // Done state: Sophisticated modern design with contemporary patterns
        return (
          <Card className="w-full max-w-md bg-gradient-to-br from-white via-blue-50/30 to-violet-50/20 backdrop-blur-sm border border-slate-200/60 shadow-2xl rounded-3xl overflow-hidden relative group">
            {/* Subtle animated background gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-100/40 via-transparent to-violet-100/40 opacity-50" />
            
            {/* Premium header with gradient */}
            <CardHeader className="relative pb-6 pt-10 px-8 bg-gradient-to-r from-slate-900 via-blue-900 to-violet-900">
              <div className="absolute inset-0 bg-gradient-to-r from-slate-900/90 via-blue-900/90 to-violet-900/90" />
              <div className="relative space-y-3 text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl mb-4">
                  <Check className="w-6 h-6 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Welcome Back</h2>
                <p className="text-blue-100 font-light text-sm leading-relaxed">
                  Modern design principles applied
                </p>
              </div>
            </CardHeader>
            
            <CardContent className="relative px-8 py-8 space-y-7">
              <div className="space-y-5">
                <div className="space-y-3">
                  <Label 
                    htmlFor="email-done" 
                    className="text-sm font-semibold text-slate-800 flex items-center gap-2.5"
                  >
                    <div className="w-5 h-5 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Mail className="w-3 h-3 text-blue-600" />
                    </div>
                    Email Address
                  </Label>
                  <Input 
                    id="email-done" 
                    type="email" 
                    placeholder="your@company.com"
                    className="border-2 border-slate-200/80 bg-white/80 backdrop-blur-sm rounded-2xl h-14 px-5 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-6 focus:ring-blue-100/60 transition-all duration-300 ease-out hover:border-slate-300/80 hover:bg-white/90 text-base shadow-sm hover:shadow-md"
                  />
                </div>
                
                <div className="space-y-3">
                  <Label 
                    htmlFor="password-done" 
                    className="text-sm font-semibold text-slate-800 flex items-center gap-2.5"
                  >
                    <div className="w-5 h-5 bg-violet-100 rounded-lg flex items-center justify-center">
                      <Lock className="w-3 h-3 text-violet-600" />
                    </div>
                    Password
                  </Label>
                  <div className="relative">
                    <Input 
                      id="password-done" 
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••••••"
                      className="border-2 border-slate-200/80 bg-white/80 backdrop-blur-sm rounded-2xl h-14 px-5 pr-14 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-6 focus:ring-blue-100/60 transition-all duration-300 ease-out hover:border-slate-300/80 hover:bg-white/90 text-base shadow-sm hover:shadow-md"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-all duration-200 p-1 rounded-lg hover:bg-slate-100/60"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </div>
              
              <Button className="w-full bg-gradient-to-r from-blue-600 via-blue-700 to-violet-700 hover:from-blue-700 hover:via-blue-800 hover:to-violet-800 text-white font-semibold py-4 h-14 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 ease-out transform hover:scale-[1.02] active:scale-[0.98] group relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative flex items-center justify-center gap-3">
                  <span className="text-base">Continue to Dashboard</span>
                  <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
                </div>
              </Button>
              
              <div className="flex items-center justify-between pt-2">
                <a href="#" className="text-sm text-blue-600 hover:text-blue-700 transition-colors duration-200 font-medium hover:underline decoration-2 underline-offset-4">
                  Forgot password?
                </a>
                <a href="#" className="text-sm text-slate-600 hover:text-slate-700 transition-colors duration-200 font-medium hover:underline decoration-2 underline-offset-4">
                  Create account
                </a>
              </div>
            </CardContent>
          </Card>
        );
      }}
    </WithAIAttention>
  );
}