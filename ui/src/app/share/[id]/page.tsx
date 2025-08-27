'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import PrototypeIframe from '@/components/PrototypeIframe';

interface PublicPrototypeData {
  id: string;
  title: string;
  description?: string;
  files: Record<string, string>;
  compiled_js: string;
  compiled_css: string;
  design_system: string;
}

// Public API client function (no auth required)
async function getPublicPrototype(id: string): Promise<PublicPrototypeData> {
  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/public/prototypes/${id}`);
  
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Prototype not found or is private');
    }
    throw new Error(`Failed to load prototype: ${response.statusText}`);
  }
  
  return response.json();
}

export default function PublicSharePage() {
  const { id } = useParams();
  const [prototype, setPrototype] = useState<PublicPrototypeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || typeof id !== 'string') {
      setError('Invalid prototype ID');
      setLoading(false);
      return;
    }

    async function loadPrototype() {
      try {
        const data = await getPublicPrototype(id as string);
        setPrototype(data);
      } catch (err) {
        console.error('Failed to load public prototype:', err);
        setError(err instanceof Error ? err.message : 'Failed to load prototype');
      } finally {
        setLoading(false);
      }
    }

    loadPrototype();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-neutral-900 mx-auto"></div>
          <p className="text-neutral-600">Loading prototype...</p>
        </div>
      </div>
    );
  }

  if (error || !prototype) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md px-4">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-neutral-900">Prototype Not Available</h1>
          <p className="text-neutral-600">{error || 'This prototype could not be found or is no longer available.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Minimal header with prototype title */}
      <div className="border-b border-neutral-200 bg-white sticky top-0 z-10">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold text-neutral-900">{prototype.title}</h1>
              {prototype.description && (
                <p className="text-sm text-neutral-600 mt-1">{prototype.description}</p>
              )}
            </div>
            <div className="text-xs text-neutral-500 font-medium bg-neutral-100 px-3 py-1 rounded-full">
              Shared Prototype
            </div>
          </div>
        </div>
      </div>

      {/* Full-width prototype iframe */}
      <div className="w-full" style={{ height: 'calc(100vh - 73px)' }}>
        <PrototypeIframe
          prototypeId={prototype.id}
          viewport="desktop"
        />
      </div>
    </div>
  );
}