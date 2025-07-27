"use client";

import { useEffect, useState } from "react";
import PrototypeLayout from "@/components/PrototypeLayout";
import PrototypeCreationInterface from "@/components/PrototypeCreationInterface";
import PrototypeGallery from "@/components/PrototypeGallery";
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
        <div className="space-y-16">
          <section className="pt-8">
            <PrototypeCreationInterface onPrototypeCreated={handlePrototypeCreated} />
          </section>
          <section>
            <div className="text-center py-8">Loading prototypes...</div>
          </section>
        </div>
      </PrototypeLayout>
    );
  }

  return (
    <PrototypeLayout>
      <div className="space-y-16">
        {/* Primary Creation Interface */}
        <section className="pt-8">
          <PrototypeCreationInterface onPrototypeCreated={handlePrototypeCreated} />
        </section>

        {/* Secondary Gallery - Only show if prototypes exist */}
        {prototypes.length > 0 && (
          <section>
            <PrototypeGallery prototypes={prototypes} />
          </section>
        )}

        {/* Show gallery with empty state if no prototypes */}
        {prototypes.length === 0 && (
          <section>
            <PrototypeGallery prototypes={prototypes} />
          </section>
        )}
      </div>
    </PrototypeLayout>
  );
}
