'use client';

import { SignInButton } from '@clerk/nextjs';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <div className="border-b border-neutral-100">
        <div className="max-w-4xl mx-auto px-8 py-32 text-center">
          <div className="max-w-3xl mx-auto">
            <h1 className="text-6xl font-bold text-neutral-900 tracking-tight mb-8 leading-none">
              Design prototypes with AI
            </h1>
            <p className="text-2xl text-neutral-600 leading-relaxed font-light mb-16">
              Be the first to turn your ideas into interactive prototypes with AI.
            </p>
            
            <div className="flex items-center justify-center space-x-6">
              <Button className="bg-neutral-900 hover:bg-neutral-800 text-white px-16 py-4 text-xl font-semibold rounded-full shadow-sm hover:shadow-lg hover:scale-105 transition-all duration-300">
                Join Waitlist
              </Button>
              <SignInButton mode="modal">
                <Button variant="outline" className="px-12 py-4 text-lg font-medium rounded-full border border-neutral-300 hover:border-neutral-400 hover:bg-neutral-50 transition-all duration-300">
                  Sign In
                </Button>
              </SignInButton>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="max-w-5xl mx-auto px-8 py-32">
        <div className="text-center mb-20">
          <h2 className="text-4xl font-bold text-neutral-900 mb-6 tracking-tight">
            Built for designers
          </h2>
          <p className="text-xl text-neutral-600 max-w-2xl mx-auto leading-relaxed">
            Turn ideas into interactive prototypes in minutes, not days
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
          <div className="border border-neutral-200/50 rounded-3xl p-10 hover:border-neutral-300 transition-all duration-300 hover:shadow-sm bg-white">
            <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center mb-8 shadow-sm">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h3 className="text-2xl font-semibold text-neutral-900 mb-4">Lightning fast</h3>
            <p className="text-neutral-600 leading-relaxed text-lg">
              Go from concept to working prototype in minutes. Our AI understands your vision and builds it instantly.
            </p>
          </div>

          <div className="border border-neutral-200/50 rounded-3xl p-10 hover:border-neutral-300 transition-all duration-300 hover:shadow-sm bg-white">
            <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center mb-8 shadow-sm">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zM21 5a2 2 0 00-2-2h-4a2 2 0 00-2 2v12a4 4 0 004 4h4a2 2 0 002-2V5z" />
              </svg>
            </div>
            <h3 className="text-2xl font-semibold text-neutral-900 mb-4">Fully interactive</h3>
            <p className="text-neutral-600 leading-relaxed text-lg">
              Create real prototypes with working interactions, not static mockups. Test user flows immediately.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}