import UserMessage from '@/components/messages/UserMessage';
import AssistantMessage from '@/components/messages/AssistantMessage';

interface VersionMarkerProps {
  versionNumber: number;
  prompt: string;
  finalResponse: string | null;
  isCurrent: boolean;
  onViewVersion: () => void;
  hasFallback?: boolean;
  cost?: number;
}

export default function VersionMarker({
  versionNumber,
  prompt,
  finalResponse,
  isCurrent,
  onViewVersion,
  hasFallback = false,
  cost
}: VersionMarkerProps) {
  const getResponseContent = () => {
    if (finalResponse) {
      return finalResponse;
    }
    
    if (hasFallback) {
      return `Version ${versionNumber} - No description available`;
    }
    
    return 'Response not available';
  };

  return (
    <div className="space-y-3 mb-5">
      {/* User Message - Right Aligned */}
      <UserMessage>
        {prompt}
      </UserMessage>

      {/* AI Response - Left Aligned with integrated version info and cost */}
      <AssistantMessage
        versionInfo={{
          versionNumber,
          isCurrent,
          onViewVersion
        }}
        cost={cost}
      >
        {getResponseContent()}
      </AssistantMessage>
    </div>
  );
}