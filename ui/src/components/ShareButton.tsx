'use client';

import { useState } from 'react';

interface ShareButtonProps {
  prototypeId: string;
  size?: 'sm' | 'md';
  variant?: 'default' | 'outline';
}

export default function ShareButton({ 
  prototypeId, 
  size = 'md', 
  variant = 'default' 
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/share/${prototypeId}`;
    
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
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
      } catch (fallbackError) {
        console.error('Fallback copy failed:', fallbackError);
        alert(`Could not copy automatically. Please copy this link manually:\n${shareUrl}`);
      }
      
      document.body.removeChild(textArea);
    }
  };

  const sizeClasses = {
    sm: 'px-3 py-2 text-xs',
    md: 'px-4 py-2 text-sm'
  };

  const variantClasses = {
    default: 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50',
    outline: 'bg-transparent border border-neutral-300 text-neutral-600 hover:bg-neutral-50'
  };

  return (
    <button
      onClick={handleShare}
      className={`
        ${sizeClasses[size]} 
        ${variantClasses[variant]}
        rounded-lg font-medium transition-all duration-200 
        hover:scale-105 shadow-sm hover:shadow-md
        flex items-center space-x-2
        ${copied ? 'bg-green-50 border-green-200 text-green-700' : ''}
      `}
      title="Copy share link"
    >
      <svg 
        className={`${size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'} ${copied ? 'text-green-600' : ''}`}
        fill="none" 
        stroke="currentColor" 
        viewBox="0 0 24 24"
      >
        {copied ? (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
        )}
      </svg>
      <span>
        {copied ? 'Copied!' : 'Share'}
      </span>
    </button>
  );
}