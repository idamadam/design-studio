'use client';

import React, { useState } from 'react';
import { CheckCircle, ChevronDown, ChevronRight, ListTodo } from 'lucide-react';

interface Todo {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed';
  priority: 'high' | 'medium' | 'low';
}

interface TodoListProps {
  todos: Todo[];
  className?: string;
}

export default function TodoList({ todos, className = '' }: TodoListProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  // Calculate progress
  const completedCount = todos.filter(todo => todo.status === 'completed').length;
  const totalCount = todos.length;
  const progressPercentage = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;
  



  // Status icons and styling with premium polish
  const getStatusIcon = (status: Todo['status']) => {
    switch (status) {
      case 'completed':
        return (
          <div className="relative">
            <CheckCircle className="h-4 w-4 text-green-600 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]" 
                        style={{ animation: 'checkComplete 400ms ease-out' }} />
          </div>
        );
      case 'in_progress':
        return <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />;
      case 'pending':
        return (
          <div className="w-4 h-4 border-2 border-neutral-300 rounded-full transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-blue-400 hover:bg-blue-50 cursor-pointer" />
        );
    }
  };


  const getTaskStyling = (status: Todo['status']) => {
    switch (status) {
      case 'completed':
        return 'line-through text-neutral-500 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]';
      case 'in_progress':
        return 'text-neutral-900 font-medium';
      case 'pending':
        return 'text-neutral-700';
    }
  };

  // Preserve original order from model
  const orderedTodos = todos;

  return (
    <>
      <style jsx>{`
        @keyframes checkComplete {
          0% { transform: scale(0.8) rotate(-5deg); opacity: 0.5; }
          50% { transform: scale(1.1) rotate(2deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div className={`bg-white border border-neutral-200 rounded-xl max-w-full overflow-hidden ${className}`}>
        {/* Header with progress */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 flex items-center justify-between hover:bg-neutral-50 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] min-w-0"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-neutral-500 flex-shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]" />
          ) : (
            <ChevronRight className="h-4 w-4 text-neutral-500 flex-shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]" />
          )}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <ListTodo className="h-4 w-4 text-blue-600 flex-shrink-0" />
            <span className="text-sm font-medium text-neutral-900">
              Tasks
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-3 flex-shrink-0">
          <span className="text-sm text-neutral-600 font-medium">
            {completedCount}/{totalCount}
          </span>
        </div>
      </button>

      {/* Progress bar */}
      <div className="px-4 pb-4 pt-1">
        <div className="w-full bg-neutral-100 rounded-full overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
             style={{ height: progressPercentage > 80 ? '6px' : '4px' }}>
          <div 
            className={`h-full rounded-full transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              progressPercentage === 100 
                ? 'bg-gradient-to-r from-green-500 to-green-600' 
                : 'bg-blue-600'
            }`}
            style={{ 
              width: `${Math.max(progressPercentage, progressPercentage > 0 ? 2 : 0)}%`,
              transform: progressPercentage === 100 ? 'scaleX(1.02)' : 'scaleX(1)',
              transformOrigin: 'left'
            }}
          />
        </div>
        {progressPercentage === 100 && totalCount > 0 && (
          <div className="text-center mt-2 text-xs text-green-600 font-medium animate-fade-in opacity-0"
               style={{ animation: 'fadeIn 300ms ease-out 200ms forwards' }}>
          </div>
        )}
      </div>

      {/* Task list */}
      {isExpanded && (
        <div className="border-t border-neutral-100">
          <div className="px-4 py-3 space-y-2">
            {orderedTodos.map((todo) => (
              <div
                key={todo.id}
                className="flex items-center gap-3 py-2"
              >
                <div className="flex-shrink-0">
                  {getStatusIcon(todo.status)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <p className={`text-sm leading-relaxed break-words overflow-hidden ${getTaskStyling(todo.status)}`}>
                    {todo.content}
                  </p>
                </div>
              </div>
            ))}
            
            {todos.length === 0 && (
              <div className="text-center py-4 text-sm text-neutral-500">
                No tasks available
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    </>
  );
}