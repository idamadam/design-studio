"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  FileText, 
  ChevronDown, 
  ChevronRight, 
  Target, 
  Lightbulb, 
  Scale, 
  TrendingUp,
  ArrowRight,
  Calendar
} from "lucide-react";

import type { DesignNotes } from "@/lib/notes";

export interface ParsedNotes {
  designGoals?: string[];
  keyDecisions?: string[];
  tradeoffs?: string[];
  learnings?: string[];
  nextSteps?: string[];
  rawContent: string;
}

interface DesignNotesProps {
  notes: DesignNotes | null;
  version: string;
  compact?: boolean;
  iteration?: {
    title: string;
    description: string;
    createdAt: string;
    notes?: string;
  };
}

// Simple markdown parser for notes
function parseNotes(content: string): ParsedNotes {
  const sections: ParsedNotes = { rawContent: content };
  
  const extractSection = (sectionName: string): string[] => {
    const patterns = [
      new RegExp(`## ${sectionName}([\\s\\S]*?)(?=## |$)`, 'i'),
      new RegExp(`\\*\\*${sectionName}\\*\\*([\\s\\S]*?)(?=\\*\\*|$)`, 'i'),
    ];
    
    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match && match[1] != null) {
        const sectionContent = match[1].trim();
        if (!sectionContent) continue;
        
        // Extract bullet points
        const bullets = sectionContent
          .split('\n')
          .filter(line => line.trim().startsWith('-'))
          .map(line => line.trim().substring(1).trim())
          .filter(line => line.length > 0);
        
        if (bullets.length > 0) return bullets;
        
        // Extract bold items (like "**Layout**: description")
        const boldItems = sectionContent
          .split('\n')
          .filter(line => line.trim().match(/^-\s*\*\*.*?\*\*:/))
          .map(line => {
            const match = line.trim().match(/^-\s*\*\*(.*?)\*\*:\s*(.*)/);
            return match ? `${match[1]}: ${match[2]}` : line.trim().substring(1).trim();
          })
          .filter(line => line.length > 0);
        
        if (boldItems.length > 0) return boldItems;
        
        // Extract any non-empty, non-header lines
        const paragraphs = sectionContent
          .split('\n')
          .map(line => line.trim())
          .filter(line => line.length > 0 && !line.startsWith('#') && !line.startsWith('##'))
          .slice(0, 5); // Limit to first 5 items
        
        if (paragraphs.length > 0) return paragraphs;
      }
    }
    return [];
  };
  
  sections.designGoals = extractSection('Design Goals');
  sections.keyDecisions = extractSection('Key Decisions');
  sections.tradeoffs = extractSection('Trade-offs|Tradeoffs');
  sections.learnings = extractSection('What Worked|Learnings|What Could Be Improved');
  sections.nextSteps = extractSection('Next Iteration Ideas|Next Steps');
  
  return sections;
}

export default function DesignNotes({ notes, version, compact = false, iteration }: DesignNotesProps) {
  const [isExpanded, setIsExpanded] = useState(!compact);
  
  if (!notes) {
    return (
      <div className="h-full flex flex-col">
        {/* Iteration Context Header */}
        <div className="p-4 border-b border-neutral-200 bg-neutral-50">
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <FileText className="h-4 w-4 text-neutral-600" />
              <h2 className="font-medium text-base">Design Notes</h2>
            </div>
            
            {iteration && (
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium text-neutral-900">{version}</span>
                  <span className="text-sm text-neutral-500">•</span>
                  <span className="text-sm text-neutral-700">{iteration.title}</span>
                </div>
                <p className="text-sm text-neutral-600">{iteration.description}</p>
                <div className="flex items-center text-sm text-neutral-500">
                  <Calendar className="h-3 w-3 mr-1" />
                  Created {new Date(iteration.createdAt).toLocaleDateString()}
                </div>
                {iteration.notes && (
                  <div className="bg-white border border-neutral-200 rounded p-2 mt-2">
                    <p className="text-sm text-neutral-700">
                      <strong>Notes:</strong> {iteration.notes}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        
        <div className="flex-1 p-4 flex items-center justify-center">
          <div className="text-center">
            <FileText className="h-8 w-8 text-neutral-400 mx-auto mb-2" />
            <p className="text-base text-neutral-500 mb-2">No design notes found for {version}</p>
            <p className="text-sm text-neutral-400">
              💡 Add notes: Create <code className="bg-neutral-100 px-1 rounded">{version}.notes.md</code>
            </p>
          </div>
        </div>
      </div>
    );
  }

  const parsed = parseNotes(notes.content);

  if (compact) {
    return (
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-neutral-50 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <FileText className="h-4 w-4 text-neutral-600" />
                  <CardTitle className="text-sm">Design Notes</CardTitle>
                  <Badge variant="outline" className="text-sm">{version}</Badge>
                </div>
                <Button variant="ghost" size="sm">
                  {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
              </div>
              <CardDescription className="text-left">
                Last updated {notes.lastModified.toLocaleDateString('en-US')}
              </CardDescription>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="pt-0">
              <DesignNotesContent parsed={parsed} />
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Enhanced Iteration Context Header */}
      <div className="p-4 border-b border-neutral-200 bg-neutral-50">
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <FileText className="h-4 w-4 text-neutral-600" />
            <h2 className="font-medium text-base">Design Notes</h2>
          </div>
          
          {iteration && (
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-medium text-neutral-900">{version}</span>
                <span className="text-sm text-neutral-500">•</span>
                <span className="text-sm text-neutral-700">{iteration.title}</span>
              </div>
              <p className="text-sm text-neutral-600">{iteration.description}</p>
              <div className="flex items-center text-sm text-neutral-500">
                <Calendar className="h-3 w-3 mr-1" />
                Created {new Date(iteration.createdAt).toLocaleDateString()}
              </div>
              {iteration.notes && (
                <div className="bg-white border border-neutral-200 rounded p-2 mt-2">
                  <p className="text-sm text-neutral-700">
                    <strong>Notes:</strong> {iteration.notes}
                  </p>
                </div>
              )}
            </div>
          )}
          
          <div className="flex items-center text-sm text-neutral-500 pt-2 border-t border-neutral-200">
            <Calendar className="h-3 w-3 mr-1" />
            Notes updated {notes.lastModified.toLocaleDateString('en-US')}
          </div>
        </div>
      </div>
      <div className="flex-1 p-4 overflow-y-auto">
        <div className="prose prose-sm max-w-none">
          <div className="space-y-4">
            {notes.content.split('\n').map((line, index) => {
              // Parse headings
              if (line.startsWith('### ')) {
                return (
                  <h3 key={index} className="text-base font-semibold text-gray-800 mt-4 mb-2">
                    {line.substring(4)}
                  </h3>
                );
              }
              if (line.startsWith('## ')) {
                return (
                  <h2 key={index} className="text-lg font-semibold text-gray-900 mt-6 mb-3">
                    {line.substring(3)}
                  </h2>
                );
              }
              if (line.startsWith('# ')) {
                return (
                  <h1 key={index} className="text-xl font-bold text-gray-900 mt-6 mb-4">
                    {line.substring(2)}
                  </h1>
                );
              }
              // Parse bold text
              if (line.includes('**')) {
                const parts = line.split(/(\*\*.*?\*\*)/);
                return (
                  <p key={index} className="text-sm text-gray-700 leading-relaxed">
                    {parts.map((part, i) => 
                      part.startsWith('**') && part.endsWith('**') ? (
                        <strong key={i}>{part.slice(2, -2)}</strong>
                      ) : (
                        part
                      )
                    )}
                  </p>
                );
              }
              // Parse bullet points
              if (line.trim().startsWith('- ')) {
                return (
                  <div key={index} className="flex items-start text-sm text-gray-700 leading-relaxed">
                    <span className="w-1 h-1 rounded-full bg-gray-400 mt-1.5 mr-2 flex-shrink-0" />
                    <span>{line.trim().substring(2)}</span>
                  </div>
                );
              }
              // Regular paragraphs
              if (line.trim()) {
                return (
                  <p key={index} className="text-sm text-gray-700 leading-relaxed">
                    {line}
                  </p>
                );
              }
              // Empty lines for spacing
              return <div key={index} className="h-2" />;
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function DesignNotesContent({ parsed }: { parsed: ParsedNotes }) {
  const sections = [
    {
      title: "Design Goals",
      items: parsed.designGoals,
      icon: Target,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "Key Decisions",
      items: parsed.keyDecisions,
      icon: Lightbulb,
      color: "text-amber-600",
      bgColor: "bg-amber-50",
    },
    {
      title: "Trade-offs",
      items: parsed.tradeoffs,
      icon: Scale,
      color: "text-orange-600",
      bgColor: "bg-orange-50",
    },
    {
      title: "Learnings",
      items: parsed.learnings,
      icon: TrendingUp,
      color: "text-green-600",
      bgColor: "bg-green-50",
    },
    {
      title: "Next Steps",
      items: parsed.nextSteps,
      icon: ArrowRight,
      color: "text-purple-600",
      bgColor: "bg-purple-50",
    },
  ];

  const activeSections = sections.filter(section => section.items && section.items.length > 0);

  if (activeSections.length === 0) {
    return (
      <div className="text-center py-4">
        <FileText className="h-8 w-8 text-neutral-400 mx-auto mb-2" />
        <p className="text-base text-neutral-500">No structured notes found</p>
        <p className="text-sm text-neutral-400 mt-1">
          Raw content available but not in expected format
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activeSections.map((section) => {
        const Icon = section.icon;
        return (
          <div key={section.title} className={`rounded-lg p-3 ${section.bgColor} border border-neutral-200`}>
            <div className="flex items-center space-x-2 mb-2">
              <Icon className={`h-3 w-3 ${section.color}`} />
              <h4 className={`font-medium text-sm ${section.color}`}>{section.title}</h4>
            </div>
            <ul className="space-y-1">
              {section.items!.map((item, index) => (
                <li key={index} className="text-sm text-neutral-700 flex items-start leading-relaxed">
                  <span className={`w-1 h-1 rounded-full ${section.color.replace('text-', 'bg-')} mt-1.5 mr-2 flex-shrink-0`} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}