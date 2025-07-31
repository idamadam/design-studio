import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface CustomerAvatarProps {
  name: string;
  className?: string;
}

export default function CustomerAvatar({ name, className = "h-10 w-10" }: CustomerAvatarProps) {
  const initials = name.split(' ').map(n => n[0]).join('');
  
  return (
    <Avatar className={className}>
      <AvatarFallback className="bg-blue-100 text-blue-700 text-sm">
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}