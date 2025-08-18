import { CheckCircle } from 'lucide-react';

interface SuccessIndicatorProps {
  message?: string;
  className?: string;
}

export default function SuccessIndicator({ 
  message = "Changes saved successfully",
  className = "" 
}: SuccessIndicatorProps) {
  return (
    <div className={`flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg shadow-sm animate-in fade-in duration-300 data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=closed]:duration-200 ${className}`}>
      <CheckCircle className="w-4 h-4 text-green-600" />
      <span className="text-green-700 text-sm font-medium">
        {message}
      </span>
    </div>
  );
}