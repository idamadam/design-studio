import { ReactNode } from 'react';

interface UserMessageProps {
  children: ReactNode;
  className?: string;
  maxWidth?: string;
}

export default function UserMessage({ 
  children, 
  className = '',
  maxWidth = 'max-w-3xl'
}: UserMessageProps) {
  return (
    <div className="flex justify-end">
      <div className={maxWidth}>
        <div className={`bg-neutral-900 text-white rounded-2xl px-4 py-3 shadow-sm ${className}`}>
          <div className="text-sm leading-relaxed">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}