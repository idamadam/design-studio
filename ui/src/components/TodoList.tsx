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
    <div className={`bg-white rounded-2xl border border-neutral-200/50 shadow-sm hover:shadow-md transition-all duration-200 max-w-full ${className}`}>
      {/* Header with progress */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-3 flex items-center justify-between hover:bg-neutral-50 transition-all duration-200 hover:scale-105 rounded-t-2xl"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-neutral-600 flex-shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-neutral-600 flex-shrink-0" />
          )}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm">
              <AlertCircle className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="text-xs font-semibold text-neutral-900 truncate">
              Task Progress
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-2 flex-shrink-0 ml-2">
          {inProgressCount > 0 && (
            <div className="flex items-center gap-1">
              <Loader2 className="h-3 w-3 text-blue-600 animate-spin" />
              <span className="text-xs text-blue-700 font-medium">Working</span>
            </div>
          )}
          <span className="text-xs text-neutral-700 font-semibold bg-neutral-100 px-2 py-1 rounded-full">
            {completedCount}/{totalCount}
          </span>
        </div>
      </button>

      {/* Progress bar */}
      <div className="px-3 pb-2">
        <div className="w-full bg-neutral-200 rounded-full h-1.5 shadow-inner">
          <div 
            className="bg-gradient-to-r from-blue-500 to-green-500 h-1.5 rounded-full transition-all duration-500 ease-out shadow-sm"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </div>

      {/* Task list */}
      {isExpanded && (
        <div className="border-t border-neutral-100">
          <div className="p-3 space-y-1">
            {orderedTodos.map((todo, index) => (
              <div
                key={todo.id}
                className="flex items-start gap-2 p-2 rounded-2xl hover:bg-neutral-50 hover:scale-105 transition-all duration-200 animate-in fade-in-0 duration-200"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex-shrink-0 mt-0.5">
                  {getStatusIcon(todo.status)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-xs leading-relaxed break-words overflow-hidden ${getTaskStyling(todo.status)}`}>
                      {todo.content}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full border flex-shrink-0 font-medium ${getPriorityColor(todo.priority)}`}>
                      {todo.priority}
                    </span>
                  </div>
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