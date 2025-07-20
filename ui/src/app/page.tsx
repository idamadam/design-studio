"use client";

import PrototypeLayout from "@/components/PrototypeLayout";
import PrototypeCreationInterface from "@/components/PrototypeCreationInterface";
import PrototypeGallery from "@/components/PrototypeGallery";
import { getAllPrototypes } from "@/lib/prototypes";
import { useRouter } from "next/navigation";

export default function Home() {
  const prototypes = getAllPrototypes();
  const router = useRouter();

  const handlePrototypeCreated = (_prototypeId: string) => {
    // Refresh the page to show the new prototype
    // In a real implementation, you might want to get the actual prototype ID
    // from the creation process and navigate to it
    router.refresh();
  };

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
