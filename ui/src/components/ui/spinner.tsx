'use client';

import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizes = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5', 
  lg: 'h-6 w-6'
};

export default function Spinner({ size = 'md', className }: SpinnerProps) {
  return (
    <Loader2 className={cn(sizes[size], 'animate-spin', className)} />
  );
}