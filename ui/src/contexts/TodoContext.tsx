'use client';

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface Todo {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed';
  priority: 'high' | 'medium' | 'low';
}

interface TodoContextValue {
  todos: Todo[];
  hasTodos: boolean;
  updateTodos: (newTodos: Todo[]) => void;
  lastUpdated: Date | null;
  isRecentlyUpdated: boolean;
  clearTodos: () => void;
}

const TodoContext = createContext<TodoContextValue | undefined>(undefined);

interface TodoProviderProps {
  children: ReactNode;
}

export function TodoProvider({ children }: TodoProviderProps) {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [hasTodos, setHasTodos] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isRecentlyUpdated, setIsRecentlyUpdated] = useState(false);

  const updateTodos = useCallback((newTodos: Todo[]) => {
    setTodos(prevTodos => {
      // Only update if todos actually changed
      const todosChanged = JSON.stringify(prevTodos) !== JSON.stringify(newTodos);
      if (!todosChanged) {
        return prevTodos;
      }
      return newTodos;
    });
    
    // Update flags after todos update
    setHasTodos(true);
    setLastUpdated(new Date());
    setIsRecentlyUpdated(true);
    
    // Clear the "recently updated" flag after 2 seconds
    setTimeout(() => {
      setIsRecentlyUpdated(false);
    }, 2000);
  }, []);

  const clearTodos = useCallback(() => {
    setTodos([]);
    setHasTodos(false);
    setLastUpdated(null);
    setIsRecentlyUpdated(false);
  }, []);

  const value: TodoContextValue = {
    todos,
    hasTodos,
    updateTodos,
    lastUpdated,
    isRecentlyUpdated,
    clearTodos,
  };

  return (
    <TodoContext.Provider value={value}>
      {children}
    </TodoContext.Provider>
  );
}

export function useTodoContext(): TodoContextValue {
  const context = useContext(TodoContext);
  if (context === undefined) {
    throw new Error('useTodoContext must be used within a TodoProvider');
  }
  return context;
}