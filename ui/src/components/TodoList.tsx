'use client';

import React, { useState } from 'react';
import { CheckCircle, Loader2, ChevronDown, ChevronRight, ListTodo } from 'lucide-react';

interface Todo {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed';
  priority: 'high' | 'medium' | 'low';
  justUpdated?: boolean;
  updatedAt?: Date;
}

interface TodoListProps {
  todos: Todo[];
  className?: string;
  lastUpdated?: Date | null;
  isRecentlyUpdated?: boolean;
}

export default function TodoList({ todos, className = '', lastUpdated, isRecentlyUpdated = false }: TodoListProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  // Calculate progress
  const completedCount = todos.filter(todo => todo.status === 'completed').length;
  const totalCount = todos.length;
  const progressPercentage = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  // Helper to check if a task was recently updated (within last 2 seconds)
  const isTaskRecentlyUpdated = (todo: Todo) => {
    if (!todo.updatedAt || !lastUpdated) return false;
    const timeDiff = new Date(lastUpdated).getTime() - new Date(todo.updatedAt).getTime();
    return Math.abs(timeDiff) < 2000; // 2 seconds
  };

  // Status icons and styling
  const getStatusIcon = (status: Todo['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'in_progress':
        return <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />;
      case 'pending':
        return <div className="w-4 h-4 border-2 border-neutral-300 rounded-full" />; // Clean pending indicator
    }
  };


  const getTaskStyling = (status: Todo['status']) => {
    switch (status) {
      case 'completed':
        return 'line-through text-neutral-500';
      case 'in_progress':
        return 'text-neutral-900 font-medium';
      case 'pending':
        return 'text-neutral-700';
    }
  };

  // Preserve original order from model
  const orderedTodos = todos;

  return (
    <div className={`bg-white border rounded-xl max-w-full overflow-hidden transition-all duration-500 ${
      isRecentlyUpdated 
        ? 'border-blue-300 shadow-lg shadow-blue-50 ring-2 ring-blue-100' 
        : 'border-neutral-200'
    } ${className}`}>
      {/* Header with progress */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 flex items-center justify-between hover:bg-neutral-50 transition-colors min-w-0"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-neutral-500 flex-shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-neutral-500 flex-shrink-0" />
          )}
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <ListTodo className="h-4 w-4 text-blue-600 flex-shrink-0" />
            <span className="text-sm font-medium text-neutral-900 truncate">
              Tasks
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-3 flex-shrink-0">
          <span className="text-sm text-neutral-600 font-medium">
            {completedCount}/{totalCount}
          </span>
          {lastUpdated && (
            <div className="text-xs text-neutral-500">
              Updated {new Date(lastUpdated).toLocaleTimeString()}
            </div>
          )}
        </div>
      </button>

      {/* Progress bar */}
      <div className="px-4 pb-3">
        <div className="w-full bg-neutral-100 rounded-full h-2 overflow-hidden">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </div>

      {/* Task list */}
      {isExpanded && (
        <div className="border-t border-neutral-100">
          <div className="px-4 py-3 space-y-2">
            {orderedTodos.map((todo) => {
              const isRecent = isTaskRecentlyUpdated(todo);
              return (
                <div
                  key={todo.id}
                  className={`flex items-center gap-3 py-2 transition-all duration-500 ${
                    isRecent ? 'bg-blue-50 rounded-lg px-2 -mx-2 animate-pulse' : ''
                  }`}
                >
                  <div className="flex-shrink-0">
                    {getStatusIcon(todo.status)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm leading-relaxed break-words overflow-hidden ${getTaskStyling(todo.status)}`}>
                      {todo.content}
                    </p>
                    {isRecent && (
                      <div className="text-xs text-blue-600 mt-1 font-medium">
                        Just updated
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            
            {todos.length === 0 && (
              <div className="text-center py-4 text-sm text-neutral-500">
                No tasks available
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}