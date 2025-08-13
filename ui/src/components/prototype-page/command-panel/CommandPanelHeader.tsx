interface CommandPanelHeaderProps {
  messages: (string | object)[];
  modifying: boolean;
  creating: boolean;
  isCreating: boolean;
}

export default function CommandPanelHeader({
  messages,
  modifying,
  creating,
  isCreating
}: CommandPanelHeaderProps) {
  // Default state - show refinement header
  if (messages.length === 0 && !modifying && !creating) {
    return (
      <div className="px-6 pt-6 pb-3">
        <h2 className="text-lg font-semibold text-neutral-900">
          Refine Your Design
        </h2>
        <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
          What would you like to adjust?
        </p>
      </div>
    );
  }
  
  // Creating state - show build progress
  if (creating || isCreating) {
    return (
      <div className="px-6 pt-6 pb-3">
        <h2 className="text-lg font-semibold text-neutral-900">
          Build Progress
        </h2>
        <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
          Creating your prototype...
        </p>
      </div>
    );
  }
  
  // No header for active conversation states
  return null;
}