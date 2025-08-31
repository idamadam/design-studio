'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Link, Check } from 'lucide-react';
import { toast } from 'sonner';

interface ShareButtonProps {
  prototypeId: string;
  size?: 'sm' | 'md';
}

// Helper function to format URLs for display
function formatUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/');
    const lastPart = pathParts[pathParts.length - 1];
    const shortId = lastPart.length > 8 ? `...${lastPart.slice(-8)}` : lastPart;
    return `${urlObj.host}/share/${shortId}`;
  } catch {
    return url;
  }
}

export default function ShareButton({ 
  prototypeId, 
  size = 'md'
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/share/${prototypeId}`;
    
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      
      // Show toast notification with the copied URL
      toast.success('Link copied to clipboard!', {
        description: formatUrl(shareUrl),
        duration: 4000
      });
    } catch (error) {
      // Fallback for browsers that don't support clipboard API
      console.error('Failed to copy to clipboard:', error);
      
      // Create a temporary textarea element for fallback copy
      const textArea = document.createElement('textarea');
      textArea.value = shareUrl;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        
        toast.success('Link copied to clipboard!', {
          description: formatUrl(shareUrl),
          duration: 4000
        });
      } catch (fallbackError) {
        console.error('Fallback copy failed:', fallbackError);
        toast.error('Failed to copy link', {
          description: 'Please copy this link manually:',
          action: {
            label: 'Show URL',
            onClick: () => alert(`Copy this link manually:\n${shareUrl}`)
          }
        });
      }
      
      document.body.removeChild(textArea);
    }
  };

  const buttonSize = size === 'sm' ? 'sm' : 'default';

  return (
    <Button
      onClick={handleShare}
      variant={copied ? 'secondary' : 'default'}
      size={buttonSize}
      className={copied ? 'text-green-700' : ''}
      aria-label={copied ? 'Share link copied to clipboard' : 'Copy prototype share link'}
    >
      {copied ? (
        <Check className="h-4 w-4" />
      ) : (
        <Link className="h-4 w-4" />
      )}
      <span>
        {copied ? 'Copied!' : 'Copy link'}
      </span>
    </Button>
  );
}