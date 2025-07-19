import PrototypeCard from "@/components/PrototypeCard";
import { Prototype } from "@/lib/prototypes";
import { Sparkles, Terminal } from "lucide-react";

interface PrototypeGalleryProps {
  prototypes: Prototype[];
}

export default function PrototypeGallery({ prototypes }: PrototypeGalleryProps) {
  if (prototypes.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-neutral-400 mb-4">
          <Sparkles className="h-12 w-12 mx-auto" />
        </div>
        <h3 className="text-lg font-semibold text-neutral-700 mb-2">
          No prototypes yet
        </h3>
        <p className="text-neutral-500 mb-6">
          Create your first prototype to get started with Design Studio.
        </p>
        <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 max-w-md mx-auto">
          <div className="flex items-center text-sm text-neutral-600 mb-2">
            <Terminal className="h-4 w-4 mr-2" />
            Claude Code Commands
          </div>
          <p className="text-sm text-neutral-600">
            💡 Create new prototype: <code className="bg-neutral-100 px-2 py-1 rounded text-xs font-mono">/prototype &quot;your idea&quot;</code>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-neutral-900 mb-2">Your Prototypes</h2>
        <p className="text-neutral-600">
          Explore and iterate on your design experiments
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {prototypes.map((prototype) => (
          <PrototypeCard key={prototype.id} prototype={prototype} />
        ))}
      </div>

      <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
        <div className="flex items-center text-sm text-neutral-600 mb-2">
          <Terminal className="h-4 w-4 mr-2" />
          Claude Code Commands
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-neutral-600">
          <p>
            💡 Create new prototype: <code className="bg-neutral-100 px-2 py-1 rounded text-xs font-mono">/prototype &quot;idea&quot;</code>
          </p>
          <p>
            🔄 Add iteration: <code className="bg-neutral-100 px-2 py-1 rounded text-xs font-mono">/iteration prototype-id &quot;idea&quot;</code>
          </p>
        </div>
      </div>
    </div>
  );
}