'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

interface MarkdownRendererProps {
  children: string;
  className?: string;
  variant?: 'default' | 'compact' | 'tool-output';
}

export function MarkdownRenderer({ 
  children, 
  className, 
  variant = 'default' 
}: MarkdownRendererProps) {
  const getVariantClasses = () => {
    switch (variant) {
      case 'compact':
        return 'prose-sm prose-gray max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5';
      case 'tool-output':
        return 'prose-xs prose-gray max-w-none font-mono prose-p:my-0.5 prose-code:text-xs';
      default:
        return 'prose prose-sm prose-gray max-w-none';
    }
  };

  const baseClasses = cn(
    'prose-headings:text-slate-900 prose-headings:font-semibold',
    'prose-p:text-slate-700 prose-p:leading-relaxed',
    'prose-strong:text-slate-900 prose-strong:font-semibold',
    'prose-em:text-slate-700',
    'prose-code:text-rose-600 prose-code:bg-rose-50 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:font-mono',
    'prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-pre:border prose-pre:border-slate-700',
    'prose-blockquote:border-l-blue-500 prose-blockquote:bg-blue-50 prose-blockquote:text-blue-900',
    'prose-ul:list-disc prose-ol:list-decimal',
    'prose-li:text-slate-700',
    'prose-a:text-blue-600 hover:prose-a:text-blue-700 prose-a:no-underline hover:prose-a:underline',
    'prose-table:border-collapse prose-th:border prose-th:border-slate-300 prose-th:bg-slate-50 prose-th:px-3 prose-th:py-2',
    'prose-td:border prose-td:border-slate-300 prose-td:px-3 prose-td:py-2',
    getVariantClasses(),
    className
  );

  return (
    <div className={baseClasses}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Custom code block styling
          code: ({ inline, children, ...props }) => {
            if (inline) {
              return (
                <code className="text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
                  {children}
                </code>
              );
            }
            return (
              <code className="block bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto font-mono text-sm" {...props}>
                {children}
              </code>
            );
          },
          // Custom blockquote styling
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-l-blue-500 bg-blue-50 pl-4 py-2 my-4 italic text-blue-900">
              {children}
            </blockquote>
          ),
          // Custom link styling with external link detection
          a: ({ href, children }) => {
            const isExternal = href?.startsWith('http');
            return (
              <a 
                href={href} 
                className="text-blue-600 hover:text-blue-700 hover:underline"
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
              >
                {children}
                {isExternal && (
                  <span className="inline-block ml-1 text-xs">↗</span>
                )}
              </a>
            );
          },
          // Custom table styling
          table: ({ children }) => (
            <div className="overflow-x-auto my-4">
              <table className="min-w-full border-collapse border border-slate-300">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-slate-300 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-900">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-slate-300 px-3 py-2 text-slate-700">
              {children}
            </td>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}