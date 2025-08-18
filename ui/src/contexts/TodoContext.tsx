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
  clearTodos: () => void;
}

const TodoContext = createContext<TodoContextValue | undefined>(undefined);

interface TodoProviderProps {
  children: ReactNode;
}

export function TodoProvider({ children }: TodoProviderProps) {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [hasTodos, setHasTodos] = useState(false);

  const updateTodos = useCallback((newTodos: Todo[]) => {
    setTodos(prevTodos => {
      // Only update if todos actually changed
      const todosChanged = JSON.stringify(prevTodos) !== JSON.stringify(newTodos);
      if (!todosChanged) {
        return prevTodos;
      }
      return newTodos;
    });
    
    setHasTodos(true);
  }, []);

  const clearTodos = useCallback(() => {
    setTodos([]);
    setHasTodos(false);
  }, []);

  const value: TodoContextValue = {
    todos,
    hasTodos,
    updateTodos,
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