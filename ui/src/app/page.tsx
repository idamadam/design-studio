'use client';

import { Button } from '@/components/ui/button';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white relative overflow-hidden">
      {/* Subtle background pattern - ready for shader integration */}
      <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:32px_32px] opacity-30" />

      {/* Hero Section */}
      <div className="relative">
        <div className="max-w-5xl mx-auto px-8 py-48 text-center">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-7xl md:text-8xl font-bold text-neutral-900 tracking-tight mb-10 leading-none">
              Think it.<br />
              Build it.
            </h1>
            <p className="text-xl md:text-2xl text-neutral-500 leading-relaxed font-light mb-16 max-w-2xl mx-auto">
              AI-powered prototyping for designers
            </p>

            <Button className="bg-neutral-900 hover:bg-neutral-800 text-white px-20 py-6 text-xl font-medium rounded-full shadow-sm hover:shadow-md hover:scale-105 transition-all duration-200">
              Join Waitlist
            </Button>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="relative max-w-6xl mx-auto px-8 py-40">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
          <div className="group">
            <div className="w-16 h-16 bg-neutral-900 rounded-2xl flex items-center justify-center mb-8 group-hover:scale-110 transition-transform duration-200">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h3 className="text-2xl font-semibold text-neutral-900 mb-4">Instant</h3>
            <p className="text-neutral-500 leading-relaxed text-lg">
              From concept to prototype in seconds. AI that understands design.
            </p>
          </div>

          <div className="group">
            <div className="w-16 h-16 bg-neutral-900 rounded-2xl flex items-center justify-center mb-8 group-hover:scale-110 transition-transform duration-200">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zM21 5a2 2 0 00-2-2h-4a2 2 0 00-2 2v12a4 4 0 004 4h4a2 2 0 002-2V5z" />
              </svg>
            </div>
            <h3 className="text-2xl font-semibold text-neutral-900 mb-4">Interactive</h3>
            <p className="text-neutral-500 leading-relaxed text-lg">
              Real prototypes with working interactions. Not static mockups.
            </p>
          </div>

          <div className="group">
            <div className="w-16 h-16 bg-neutral-900 rounded-2xl flex items-center justify-center mb-8 group-hover:scale-110 transition-transform duration-200">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-3zM14 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1v-3z" />
              </svg>
            </div>
            <h3 className="text-2xl font-semibold text-neutral-900 mb-4">Iterative</h3>
            <p className="text-neutral-500 leading-relaxed text-lg">
              Refine and evolve your designs with natural conversation.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}