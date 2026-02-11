'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Link, Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

interface SharePopoverProps {
  prototypeId: string;
  size?: 'sm' | 'md';
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
}

export default function SharePopover({
  prototypeId,
  size = 'md',
  variant = 'default'
}: SharePopoverProps) {
  const [copied, setCopied] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const shareUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/share/${prototypeId}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      
      toast.success('Link copied to clipboard!', {
        description: shareUrl,
        duration: 3000
      });
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      
      // Fallback for browsers that don't support clipboard API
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
          description: shareUrl,
          duration: 3000
        });
      } catch (fallbackError) {
        console.error('Fallback copy failed:', fallbackError);
        toast.error('Failed to copy link', {
          description: 'Please copy the link manually from the field above'
        });
      }
      
      document.body.removeChild(textArea);
    }
  };

  const buttonSize = size === 'sm' ? 'sm' : 'default';

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={variant}
          size={buttonSize}
          aria-label="Share prototype link"
        >
          <Link className="h-4 w-4" />
          <span>Share</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96" align="end">
        <div className="space-y-4">
          <div>
            <h4 className="font-medium text-sm text-foreground mb-1">
              Share this prototype
            </h4>
            <p className="text-xs text-muted-foreground">
              Anyone with this link can view the prototype
            </p>
          </div>
          
          <div className="space-y-2">
            <label htmlFor="share-url" className="text-xs font-medium text-foreground">
              Share link
            </label>
            <div className="flex items-center space-x-2">
              <input
                id="share-url"
                type="text"
                value={shareUrl}
                readOnly
                className="flex-1 px-3 py-2 text-sm bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring select-all"
                onFocus={(e) => e.target.select()}
              />
              <Button
                onClick={handleCopy}
                variant={copied ? 'secondary' : 'outline'}
                size="sm"
                className={copied ? 'text-green-700' : ''}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copy</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}