"use client";

import { useEffect, useState } from "react";
import PrototypeLayout from "@/components/PrototypeLayout";
import PrototypeCreationInterface from "@/components/PrototypeCreationInterface";
import PrototypeGallery from "@/components/PrototypeGallery";
import PrototypeCardSkeleton from "@/components/PrototypeCardSkeleton";
import { getAllPrototypes } from "@/lib/prototypes";
import { Prototype } from "@/lib/types";
import { useRouter } from "next/navigation";

export default function Home() {
  const [prototypes, setPrototypes] = useState<Prototype[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const handlePrototypeCreated = (_prototypeId: string) => {
    // Refresh the page to show the new prototype
    // In a real implementation, you might want to get the actual prototype ID
    // from the creation process and navigate to it
    router.refresh();
  };

  useEffect(() => {
    const loadPrototypes = async () => {
      try {
        const allPrototypes = await getAllPrototypes();
        setPrototypes(allPrototypes);
      } catch (error) {
        console.error('Failed to load prototypes:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadPrototypes();
  }, []);

  if (isLoading) {
    return (
      <PrototypeLayout>
        <div className="space-y-12 md:space-y-20">
          {/* Primary Creation Zone */}
          <section className="pt-4 md:pt-8">
            <div className="bg-gradient-to-b from-blue-50/50 to-transparent rounded-xl md:rounded-2xl p-4 md:p-8 -m-2 md:-m-4">
              <PrototypeCreationInterface onPrototypeCreated={handlePrototypeCreated} />
            </div>
          </section>

          {/* Visual Separator */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-neutral-200"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-neutral-50 text-neutral-500 font-medium">
                Loading Your Design Studio
              </span>
            </div>
          </div>

          {/* Gallery Zone - Loading State */}
          <section className="pb-4 md:pb-8">
            <div className="bg-white rounded-xl md:rounded-2xl border border-neutral-200/60 p-4 md:p-8 shadow-sm">
              <div className="space-y-8">
                <div className="text-center">
                  <h2 className="text-2xl font-bold text-neutral-900 mb-2">Your Prototypes</h2>
                  <p className="text-neutral-600">Loading your design experiments...</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <PrototypeCardSkeleton count={6} />
                </div>
              </div>
            </div>
          </section>
        </div>
      </PrototypeLayout>
    );
  }

  return (
    <PrototypeLayout>
      <div className="space-y-12 md:space-y-20">
        {/* Primary Creation Zone */}
        <section className="pt-4 md:pt-8">
          <div className="bg-gradient-to-b from-blue-50/50 to-transparent rounded-xl md:rounded-2xl p-4 md:p-8 -m-2 md:-m-4">
            <PrototypeCreationInterface onPrototypeCreated={handlePrototypeCreated} />
          </div>
        </section>

        {/* Visual Separator */}
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-neutral-200"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-4 bg-neutral-50 text-neutral-500 font-medium">
              {prototypes.length > 0 ? 'Your Design Studio' : 'Ready to Start Creating'}
            </span>
          </div>
        </div>

        {/* Gallery Zone */}
        <section className="pb-4 md:pb-8">
          <div className="bg-white rounded-xl md:rounded-2xl border border-neutral-200/60 p-4 md:p-8 shadow-sm">
            {prototypes.length > 0 ? (
              <PrototypeGallery prototypes={prototypes} />
            ) : (
              <PrototypeGallery prototypes={prototypes} />
            )}
          </div>
        </section>
      </div>
    </PrototypeLayout>
  );
}
