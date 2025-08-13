"use client"

import { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { SignInButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

interface UnauthenticatedPrototypePageProps {
  router: AppRouterInstance;
}

export default function UnauthenticatedPrototypePage({ router }: UnauthenticatedPrototypePageProps) {
  return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
      <div className="text-center max-w-md mx-auto p-6">
        <div className="w-16 h-16 mx-auto mb-6 bg-blue-100 rounded-2xl flex items-center justify-center">
          <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        
        <h1 className="text-2xl font-bold text-neutral-900 mb-4">
          Access Required
        </h1>
        
        <p className="text-neutral-600 mb-8 leading-relaxed">
          Please sign in to view and work with your prototypes.
        </p>
        
        <div className="flex flex-col gap-3">
          <SignInButton>
            <Button className="bg-neutral-900 hover:bg-neutral-800 text-white px-8 py-4 rounded-full hover:scale-105 transition-all duration-200 shadow-sm hover:shadow-lg hover:shadow-neutral-900/20">
              Continue to Design Studio
            </Button>
          </SignInButton>
          <Button 
            variant="outline"
            onClick={() => router.push('/studio')}
            className="px-8 py-4 rounded-full hover:scale-105 transition-all duration-200"
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            Back to Home
          </Button>
        </div>
      </div>
    </div>
  );
}