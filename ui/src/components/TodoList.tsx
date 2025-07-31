'use client';

import React, { useState } from 'react';
import { CheckCircle, Clock, Loader2, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';
import { Button } from './ui/button';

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
        return <CheckCircle className="h-3 w-3 text-green-600" />;
      case 'in_progress':
        return <Loader2 className="h-3 w-3 text-blue-600 animate-spin" />;
      case 'pending':
        return <Clock className="h-3 w-3 text-neutral-400" />;
    }
  };

  const getPriorityColor = (priority: Todo['priority']) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'low':
        return 'bg-neutral-100 text-neutral-600 border-neutral-200';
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
    <div className={`bg-white rounded-lg border border-neutral-200 shadow-sm max-w-full ${className}`}>
      {/* Header with progress */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-2 flex items-center justify-between hover:bg-neutral-50 transition-colors rounded-t-lg"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-neutral-600 flex-shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-neutral-600 flex-shrink-0" />
          )}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-5 h-5 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
              <AlertCircle className="h-3 w-3 text-blue-600" />
            </div>
            <span className="text-xs font-medium text-neutral-900 truncate">
              Task Progress
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-3 flex-shrink-0 ml-2">
          {inProgressCount > 0 && (
            <div className="flex items-center gap-1">
              <Loader2 className="h-3 w-3 text-blue-600 animate-spin" />
              <span className="text-xs text-blue-600 font-medium">Working</span>
            </div>
          )}
          <span className="text-xs text-neutral-600 font-medium bg-neutral-100 px-2 py-1 rounded-full">
            {completedCount}/{totalCount}
          </span>
        </div>
      </button>

      {/* Progress bar */}
      <div className="px-2 pb-1">
        <div className="w-full bg-neutral-200 rounded-full h-1">
          <div 
            className="bg-gradient-to-r from-blue-500 to-green-500 h-1 rounded-full transition-all duration-500 ease-out"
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
                className="flex items-start gap-2 p-1.5 rounded hover:bg-neutral-50 transition-colors animate-in fade-in-0 duration-200"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex-shrink-0 mt-0.5">
                  {getStatusIcon(todo.status)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-xs leading-relaxed ${getTaskStyling(todo.status)}`}>
                      {todo.content}
                    </p>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full border flex-shrink-0 ${getPriorityColor(todo.priority)}`}>
                      {todo.priority}
                    </span>
                  </div>
                </div>
              </div>
            ))}
            
            {todos.length === 0 && (
              <div className="text-center py-2 text-xs text-neutral-500">
                No tasks available
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}