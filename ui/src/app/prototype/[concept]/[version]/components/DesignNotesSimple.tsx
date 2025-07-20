"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { 
  FileText, 
  ChevronDown, 
  ChevronRight
} from "lucide-react";

import type { DesignNotes } from "@/lib/notes";

interface DesignNotesSimpleProps {
  notes: DesignNotes | null;
  version: string;
}

// Extract 3-4 key bullet points from notes content
function extractKeyBullets(content: string): string[] {
  const bullets: string[] = [];
  
  // Split into lines and look for bullet points
  const lines = content.split('\n');
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    // Skip headers and empty lines
    if (trimmed.startsWith('#') || !trimmed) continue;
    
    // Extract bullet points
    if (trimmed.startsWith('- ')) {
      const bullet = trimmed.substring(2).trim();
      if (bullet && bullets.length < 4) {
        bullets.push(bullet);
      }
    }
    
    // If we have 4 bullets, stop
    if (bullets.length >= 4) break;
  }
  
  // If no bullets found, try to extract first few meaningful sentences
  if (bullets.length === 0) {
    const sentences = content
      .replace(/#{1,6}\s.*$/gm, '') // Remove headers
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 20 && s.length < 150) // Reasonable sentence length
      .slice(0, 3);
    
    bullets.push(...sentences.map(s => s.endsWith('.') ? s : s + '.'));
  }
  
  return bullets;
}

export default function DesignNotesSimple({ notes, version }: DesignNotesSimpleProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  if (!notes) {
    return (
      <div className="border border-neutral-200 rounded-lg bg-neutral-50">
        <div className="p-3 text-center">
          <FileText className="h-4 w-4 text-neutral-400 mx-auto mb-1" />
          <p className="text-xs text-neutral-500">No design notes for {version}</p>
        </div>
      </div>
    );
  }

  const keyBullets = extractKeyBullets(notes.content);

  return (
    <div className="border border-neutral-200 rounded-lg bg-white">
      <div 
        className="p-3 cursor-pointer hover:bg-neutral-50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <FileText className="h-4 w-4 text-neutral-600" />
            <span className="text-sm font-medium text-neutral-900">Design Notes</span>
            <span className="text-xs text-neutral-500 bg-neutral-100 px-1.5 py-0.5 rounded">
              {version}
            </span>
          </div>
          <Button variant="ghost" size="sm" className="h-5 w-5 p-0">
            {isExpanded ? 
              <ChevronDown className="h-3 w-3" /> : 
              <ChevronRight className="h-3 w-3" />
            }
          </Button>
        </div>
        
        {/* Always show first bullet as preview */}
        {keyBullets.length > 0 && (
          <div className="text-xs text-neutral-600 flex items-start">
            <span className="w-1 h-1 rounded-full bg-neutral-400 mt-1.5 mr-2 flex-shrink-0" />
            <span className={isExpanded ? "hidden" : "line-clamp-2"}>
              {keyBullets[0]}
            </span>
          </div>
        )}
      </div>
      
      {isExpanded && (
        <div className="px-3 pb-3 space-y-2 border-t border-neutral-100">
          {keyBullets.map((bullet, index) => (
            <div key={index} className="text-xs text-neutral-600 flex items-start leading-relaxed">
              <span className="w-1 h-1 rounded-full bg-neutral-400 mt-1.5 mr-2 flex-shrink-0" />
              <span>{bullet}</span>
            </div>
          ))}
          
          <div className="text-xs text-neutral-400 mt-2 pt-2 border-t border-neutral-100">
            Updated {notes.lastModified.toLocaleDateString()}
          </div>
        </div>
      )}
    </div>
  );
}