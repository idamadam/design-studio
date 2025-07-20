import { Bot, User } from 'lucide-react';

interface TriageIndicatorProps {
  aiTriage: 'auto' | 'human';
  className?: string;
}

export default function TriageIndicator({ aiTriage, className = "text-xs font-medium" }: TriageIndicatorProps) {
  const getTriageDisplay = (aiTriage: string) => {
    return aiTriage === 'auto' 
      ? { color: 'text-emerald-600', label: 'AI ready', icon: Bot }
      : { color: 'text-amber-600', label: 'You needed', icon: User };
  };

  const triage = getTriageDisplay(aiTriage);
  const Icon = triage.icon;

  return (
    <div className={`flex items-center gap-1 ${triage.color} ${className}`}>
      <Icon className="h-3 w-3" />
      <span>{triage.label}</span>
    </div>
  );
}