import { ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';

interface VersionInfo {
  versionNumber: number;
  isCurrent: boolean;
  onViewVersion: () => void;
}

interface AssistantMessageProps {
  children: ReactNode;
  className?: string;
  maxWidth?: 'default' | 'wide';
  enableMarkdown?: boolean;
  versionInfo?: VersionInfo;
  cost?: number;
}

export default function AssistantMessage({ 
  children, 
  className = '', 
  maxWidth = 'wide',
  enableMarkdown = true,
  versionInfo,
  cost
}: AssistantMessageProps) {
  const maxWidthClass = maxWidth === 'wide' ? 'max-w-4xl' : 'max-w-3xl';
  
  const renderContent = () => {
    if (enableMarkdown && typeof children === 'string') {
      return (
        <div className="text-sm text-neutral-800 leading-relaxed">
          <ReactMarkdown 
            components={{
              // Customize markdown elements to match our design
              p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
              code: ({ children, className }) => {
                const isInline = !className;
                if (isInline) {
                  return <code className="bg-neutral-100 px-1.5 py-0.5 rounded text-xs font-mono">{children}</code>;
                }
                return <pre className="bg-neutral-50 p-3 rounded-lg overflow-x-auto"><code className="text-xs font-mono">{children}</code></pre>;
              },
              ul: ({ children }) => <ul className="list-disc pl-4 mb-3 last:mb-0">{children}</ul>,
              ol: ({ children }) => <ol className="list-decimal pl-4 mb-3 last:mb-0">{children}</ol>,
              li: ({ children }) => <li className="mb-1">{children}</li>,
              h1: ({ children }) => <h1 className="text-lg font-semibold mb-2 text-neutral-900">{children}</h1>,
              h2: ({ children }) => <h2 className="text-base font-semibold mb-2 text-neutral-900">{children}</h2>,
              h3: ({ children }) => <h3 className="text-sm font-semibold mb-2 text-neutral-900">{children}</h3>,
              blockquote: ({ children }) => <blockquote className="border-l-4 border-neutral-300 pl-4 italic text-neutral-600 mb-3">{children}</blockquote>,
              strong: ({ children }) => <strong className="font-semibold text-neutral-900">{children}</strong>,
              em: ({ children }) => <em className="italic">{children}</em>
            }}
          >
            {children}
          </ReactMarkdown>
        </div>
      );
    }
    
    return (
      <div className="text-sm text-neutral-800 leading-relaxed whitespace-pre-wrap">
        {children}
      </div>
    );
  };
  
  return (
    <div className="flex justify-start">
      <div className={maxWidthClass}>
        <div className={`bg-white border border-neutral-200 rounded-2xl px-5 py-4 shadow-sm ${className}`}>
          {renderContent()}
          
          {/* Cost display */}
          {cost && (
            <div className="mt-3 flex">
              <div className="text-xs text-neutral-500 bg-neutral-100 px-2 py-1 rounded-full">
                ${cost.toFixed(4)}
              </div>
            </div>
          )}
          
          {/* Version Button - only show for non-current versions */}
          {versionInfo && !versionInfo.isCurrent && (
            <div className="mt-4 pt-3 border-t border-neutral-100">
              <Button
                variant="outline"
                size="lg"
                onClick={versionInfo.onViewVersion}
                className="text-xs px-3 py-1.5 h-auto border-neutral-300 hover:bg-neutral-50 text-neutral-600"
              >
                View Version {versionInfo.versionNumber}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}