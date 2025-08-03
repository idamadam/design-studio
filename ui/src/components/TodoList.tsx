'use client';

import React, { useState } from 'react';
import { CheckCircle, Clock, Loader2, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';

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
  const inProgressCount = todos.filter(todo => todo.status === 'in_progress').length;
  const totalCount = todos.length;
  const progressPercentage = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  // Status icons and styling
  const getStatusIcon = (status: Todo['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-3.5 w-3.5 text-green-600" />;
      case 'in_progress':
        return <Loader2 className="h-3.5 w-3.5 text-blue-600 animate-spin" />;
      case 'pending':
        return <Clock className="h-3.5 w-3.5 text-neutral-500" />;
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

  // Group todos by status for better organization
  const inProgressTodos = todos.filter(todo => todo.status === 'in_progress');
  const pendingTodos = todos.filter(todo => todo.status === 'pending');
  const completedTodos = todos.filter(todo => todo.status === 'completed');
  const orderedTodos = [...inProgressTodos, ...pendingTodos, ...completedTodos];

  return (
    <div className={`bg-white rounded-2xl border border-neutral-200/50 shadow-sm hover:shadow-md transition-all duration-200 max-w-full overflow-hidden ${className}`}>
      {/* Header with progress */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-2 flex items-center justify-between hover:bg-neutral-50 transition-all duration-200 hover:scale-105 rounded-t-2xl min-w-0"
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-neutral-600 flex-shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-neutral-600 flex-shrink-0" />
          )}
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
            <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
              <AlertCircle className="h-3 w-3 text-white" />
            </div>
            <span className="text-xs font-semibold text-neutral-900 truncate">
              Tasks
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 flex-shrink-0 ml-1">
          {inProgressCount > 0 && (
            <div className="flex items-center gap-0.5">
              <Loader2 className="h-2.5 w-2.5 text-blue-600 animate-spin" />
              <span className="text-xs text-blue-700 font-medium hidden sm:inline">Work</span>
            </div>
          )}
          <span className="text-xs text-neutral-700 font-semibold bg-neutral-100 px-1.5 py-0.5 rounded-full">
            {completedCount}/{totalCount}
          </span>
        </div>
      </button>

      {/* Progress bar */}
      <div className="px-2 pb-2">
        <div className="w-full bg-neutral-200 rounded-full h-1.5 shadow-inner overflow-hidden">
          <div 
            className="bg-gradient-to-r from-blue-500 to-green-500 h-1.5 rounded-full transition-all duration-500 ease-out shadow-sm"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </div>

      {/* Task list */}
      {isExpanded && (
        <div className="border-t border-neutral-100">
          <div className="p-2 space-y-1">
            {orderedTodos.map((todo, index) => (
              <div
                key={todo.id}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl hover:bg-neutral-50 hover:scale-105 transition-all duration-200 animate-in fade-in-0 duration-200"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex-shrink-0">
                  {getStatusIcon(todo.status)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <p className={`text-xs leading-relaxed break-words overflow-hidden ${getTaskStyling(todo.status)}`}>
                    {todo.content}
                  </p>
                </div>
              </div>
            ))}
            
            {todos.length === 0 && (
              <div className="text-center py-3 text-xs text-neutral-500 font-medium">
                No tasks available
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}