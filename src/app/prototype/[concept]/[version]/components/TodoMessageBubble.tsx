"use client";

import { useState, useEffect } from "react";
import { CheckSquare, Square, ChevronDown, ChevronRight, ListTodo, CheckCircle } from "lucide-react";
import { ParsedClaudeMessage, MessageParser } from "./MessageParser";

interface TodoMessageBubbleProps {
  message: ParsedClaudeMessage;
  formatTime: (date: Date) => string;
}

interface Todo {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed';
  priority: 'high' | 'medium' | 'low';
}

export function TodoMessageBubble({ message, formatTime }: TodoMessageBubbleProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  
  const todos: Todo[] = message.toolUse?.input?.todos || [];
  const completedCount = todos.filter(t => t.status === 'completed').length;
  const inProgressCount = todos.filter(t => t.status === 'in_progress').length;
  const pendingCount = todos.filter(t => t.status === 'pending').length;
  const totalCount = todos.length;
  
  // Show success animation for new todo updates
  useEffect(() => {
    setShowSuccessAnimation(true);
    const timer = setTimeout(() => setShowSuccessAnimation(false), 2000);
    return () => clearTimeout(timer);
  }, [message.id]);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200';
      case 'medium': return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'low': return 'text-blue-600 bg-blue-50 border-blue-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckSquare className="w-4 h-4 text-green-600" />;
      case 'in_progress': return <div className="w-4 h-4 rounded border-2 border-blue-600 bg-blue-100" />;
      case 'pending': return <Square className="w-4 h-4 text-gray-400" />;
      default: return <Square className="w-4 h-4 text-gray-400" />;
    }
  };

  return (
    <div className="flex items-start space-x-3">
      <div className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-all duration-500 ${
        showSuccessAnimation 
          ? 'bg-green-100 scale-110' 
          : 'bg-indigo-100'
      }`}>
        {showSuccessAnimation ? (
          <CheckCircle className="h-3 w-3 text-green-600" />
        ) : (
          <ListTodo className="h-3 w-3 text-indigo-600" />
        )}
      </div>
      
      <div className="flex-1 min-w-0 max-w-[calc(100%-2rem)]">
        <div className={`rounded-lg transition-all duration-500 ${
          showSuccessAnimation
            ? 'bg-green-50 border border-green-200'
            : 'bg-indigo-50 border border-indigo-200'
        }`}>
          {/* Header */}
          <div className={`p-3 border-b transition-all duration-500 ${
            showSuccessAnimation ? 'border-green-200' : 'border-indigo-200'
          }`}>
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className={`flex items-center space-x-2 text-sm font-medium hover:opacity-70 w-full transition-colors duration-500 ${
                showSuccessAnimation ? 'text-green-900' : 'text-indigo-900'
              }`}
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
              {showSuccessAnimation ? (
                <CheckCircle className="w-4 h-4" />
              ) : (
                <ListTodo className="w-4 h-4" />
              )}
              <span>
                {showSuccessAnimation 
                  ? 'Todo List Successfully Updated!' 
                  : 'Todo List Updated'
                }
              </span>
              {showSuccessAnimation && totalCount > 0 && (
                <span className="ml-auto text-xs font-normal opacity-75">
                  {completedCount}/{totalCount} completed
                </span>
              )}
            </button>
            
            {/* Summary stats */}
            <div className={`flex items-center space-x-3 mt-2 text-xs transition-colors duration-500 ${
              showSuccessAnimation ? 'text-green-700' : 'text-indigo-700'
            }`}>
              <span className="flex items-center space-x-1">
                <CheckSquare className="w-3 h-3" />
                <span>{completedCount} completed</span>
              </span>
              {inProgressCount > 0 && (
                <span className="flex items-center space-x-1">
                  <div className="w-3 h-3 rounded border border-blue-600 bg-blue-100" />
                  <span>{inProgressCount} in progress</span>
                </span>
              )}
              {pendingCount > 0 && (
                <span className="flex items-center space-x-1">
                  <Square className="w-3 h-3" />
                  <span>{pendingCount} pending</span>
                </span>
              )}
            </div>
          </div>

          {/* Todo list */}
          {isExpanded && (
            <div className="p-3 space-y-2">
              {todos.map((todo) => (
                <div key={todo.id} className="flex items-start space-x-3 p-2 bg-white rounded border">
                  <div className="flex-shrink-0 pt-0.5">
                    {getStatusIcon(todo.status)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm leading-relaxed ${
                      todo.status === 'completed' 
                        ? 'line-through text-gray-500' 
                        : todo.status === 'in_progress'
                        ? 'font-medium text-gray-900'
                        : 'text-gray-700'
                    }`}>
                      {todo.content}
                    </p>
                    
                    <div className="flex items-center space-x-2 mt-1">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${getPriorityColor(todo.priority)}`}>
                        {todo.priority}
                      </span>
                      <span className="text-xs text-gray-500">
                        {todo.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {/* Metadata and timestamp */}
        <div className="flex items-center justify-between text-xs text-gray-500 mt-1">
          <span>{formatTime(message.timestamp)}</span>
          {message.metadata?.tokens && (
            <span>
              {MessageParser.formatTokens(message.metadata.tokens)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}