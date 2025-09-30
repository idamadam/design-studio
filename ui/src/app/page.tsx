'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import DemoCreationFlow from '@/components/DemoCreationFlow';
import { MeshGradient } from '@paper-design/shaders-react';
import { useClerk } from '@clerk/nextjs';

export default function HomePage() {
  const clerk = useClerk();
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 1920, height: 1080 });

  useEffect(() => {
    const updateDimensions = () => {
      setDimensions({ width: window.innerWidth, height: window.innerHeight });
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  return (
    <div className="min-h-screen bg-white relative overflow-hidden">
      <div className="absolute inset-0 w-full h-full">
        <MeshGradient
          width={dimensions.width}
          height={dimensions.height}
          colors={["#e8eeff", "#f5f0ff", "#ffffff"]}
          distortion={1.2}
          swirl={0.3}
          grainMixer={0}
          grainOverlay={0}
          speed={0.4}
          rotation={45}
        />
      </div>

      {/* Subtle background pattern - ready for shader integration */}
      <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:32px_32px] opacity-30" />

      {/* Hero Section with Demo */}
      <div className="relative">
        <div className="max-w-7xl mx-auto px-8 py-24">
          {/* Hero Text */}
          <div className="text-center mb-16">
            <h1 className="text-7xl md:text-8xl font-bold text-neutral-900 tracking-tight mb-10 leading-none">
              Think it.<br />
              Build it.
            </h1>
            <p className="text-xl md:text-2xl text-neutral-500 leading-relaxed font-light mb-12 max-w-2xl mx-auto">
              AI-powered prototyping for designers
            </p>
          </div>

          {/* Demo */}
          <DemoCreationFlow onComplete={() => setShowWaitlist(true)} />

          {/* CTA Button - animates in after demo completes */}
          <div
            className={`text-center mt-16 transition-all duration-700 ${
              showWaitlist ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
            }`}
          >
            {showWaitlist && (
              <Button
                onClick={() => clerk.openWaitlist()}
                className="bg-neutral-900 hover:bg-neutral-800 text-white px-20 py-6 text-xl font-medium rounded-full shadow-sm hover:shadow-md hover:scale-105 transition-all duration-200"
              >
                Join Waitlist
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}