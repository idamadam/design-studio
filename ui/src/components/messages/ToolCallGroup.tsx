'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ChevronRight, ChevronDown } from 'lucide-react';
import { getActivitySummary, getToolLabelWithFile, getToolIcon } from '@/lib/tool-labels';
import SystemMessage from '../SystemMessage';

interface ToolCallGroupProps {
  toolCalls: { name: string; input?: Record<string, unknown> }[];
  isStreaming: boolean;
  isLastToolCall: boolean;
}

export default function ToolCallGroup({ toolCalls, isStreaming, isLastToolCall }: ToolCallGroupProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const wasStreamingRef = useRef(false);
  const isActivelyStreaming = isStreaming && isLastToolCall;

  // Auto-expand during streaming, auto-collapse after
  useEffect(() => {
    if (isActivelyStreaming) {
      wasStreamingRef.current = true;
      // Expand via microtask to avoid sync setState in effect
      const id = requestAnimationFrame(() => setIsExpanded(true));
      return () => cancelAnimationFrame(id);
    } else if (wasStreamingRef.current) {
      const timer = setTimeout(() => {
        setIsExpanded(false);
        wasStreamingRef.current = false;
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [isActivelyStreaming]);

  // Single tool call — render inline
  if (toolCalls.length === 1) {
    const tool = toolCalls[0];
    const Icon = getToolIcon(tool.name);
    return (
      <SystemMessage
        message={getToolLabelWithFile(tool.name, tool.input)}
        isLastToolCall={isLastToolCall}
        icon={Icon || undefined}
        iconClassName="text-neutral-500"
      />
    );
  }

  // Multiple tool calls — collapsible group
  const summary = getActivitySummary(toolCalls.map(t => t.name));
  const shouldShimmer = isStreaming && isLastToolCall;

  return (
    <div className="mb-3 animate-in fade-in-0 duration-300">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 text-sm text-neutral-600 hover:text-neutral-800 transition-colors duration-150"
      >
        {isExpanded ? (
          <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
        )}
        <span className={`leading-relaxed ${shouldShimmer ? 'shimmer' : ''}`}>
          {summary}
        </span>
        <span className="text-neutral-400 text-xs">{toolCalls.length}</span>
      </button>

      {isExpanded && (
        <div className="mt-2 ml-1 border-l-2 border-neutral-200 pl-3 space-y-1.5">
          {toolCalls.map((tool, index) => {
            const Icon = getToolIcon(tool.name);
            return (
              <div key={index} className="flex items-center gap-2 text-sm text-neutral-500">
                {Icon && <Icon className="w-3.5 h-3.5 flex-shrink-0" />}
                <span className="leading-relaxed">
                  {getToolLabelWithFile(tool.name, tool.input)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
