'use client';

import { useState, useCallback, useRef } from 'react';
import { apiClient, StreamEvent } from '@/lib/simple-api-client';
import { createStreamHandler, StreamMessage, StreamResult } from '@/lib/stream-handler';

export type PrototypeStatus = 'idle' | 'creating' | 'modifying' | 'fixing';

export interface ImageFile {
  id: string;
  filename: string;
  data: string;
  preview?: string;
  size: number;
}

export function usePrototype() {
  const [status, setStatus] = useState<PrototypeStatus>('idle');
  const [messages, setMessages] = useState<StreamMessage[]>([]);
  const [command, setCommand] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const creationStartedRef = useRef(false);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const modify = useCallback(async (
    prototypeId: string,
    commandText: string,
    onComplete?: (result: StreamResult) => void,
    images?: ImageFile[]
  ) => {
    if (!commandText.trim() || status !== 'idle') return;

    setStatus('modifying');
    setMessages([{
      type: 'user_command',
      command: commandText,
      timestamp: new Date().toISOString(),
    } as unknown as StreamEvent]);
    setCommand('');

    try {
      const apiImages = images?.map(img => ({ filename: img.filename, data: img.data }));
      let result: StreamResult = { success: false };

      const handler = createStreamHandler(
        (msg) => setMessages(prev => [...prev, msg]),
        (r) => { result = r; }
      );

      await apiClient.modifyPrototype(prototypeId, commandText.trim(), handler, apiImages);
      onComplete?.(result);
    } catch (error) {
      console.error('Modification error:', error);
      const errorMessage = `Error: ${error instanceof Error ? error.message : 'Failed to modify prototype'}`;
      setMessages(prev => [...prev, errorMessage]);
      onComplete?.({
        success: false,
        error: { type: 'network', message: error instanceof Error ? error.message : 'Failed to modify prototype' },
      });
    } finally {
      setStatus('idle');
    }
  }, [status]);

  const create = useCallback(async (
    idea: string,
    theme: string = 'default',
    onComplete?: (result: StreamResult) => void,
    images?: ImageFile[]
  ) => {
    if (!idea?.trim() || creationStartedRef.current) return;
    creationStartedRef.current = true;

    setStatus('creating');
    setMessages([{
      type: 'user_command',
      command: idea.trim(),
      timestamp: new Date().toISOString(),
    } as unknown as StreamEvent]);

    try {
      const apiImages = images?.map(img => ({ filename: img.filename, data: img.data }));
      let result: StreamResult = { success: false };

      const handler = createStreamHandler(
        (msg) => {
          let parsed: StreamMessage = msg;
          if (typeof msg === 'string') {
            try { parsed = JSON.parse(msg); } catch { /* keep as string */ }
          }
          setMessages(prev => [...prev, parsed]);
        },
        (r) => { result = r; }
      );

      await apiClient.createPrototype(idea.trim(), handler, theme, apiImages);
      onComplete?.(result);
    } catch (error) {
      console.error('Creation error:', error);
      onComplete?.({
        success: false,
        error: { type: 'network', message: error instanceof Error ? error.message : 'Failed to create prototype' },
      });
    } finally {
      setStatus('idle');
      creationStartedRef.current = false;
    }
  }, []);

  const fixError = useCallback(async (
    prototypeId: string,
    error: Record<string, unknown>,
    errorType: 'compilation' | 'runtime',
    onComplete?: (result: StreamResult) => void
  ) => {
    if (!error || !prototypeId || status !== 'idle') return;

    setStatus('fixing');
    const initialMessage = `Analyzing ${errorType} error and applying fix...`;
    setMessages([initialMessage]);

    try {
      let result: StreamResult = { success: false };

      const handler = createStreamHandler(
        (msg) => setMessages(prev => [...prev, msg]),
        (r) => {
          result = r;
          if (r.success) {
            setMessages(prev => [...prev, 'Error resolved successfully.']);
          }
        }
      );

      await apiClient.retryWithError(prototypeId, error, handler);
      onComplete?.(result);
    } catch (error) {
      console.error('Error recovery failed:', error);
      const errorMessage = 'Fix attempt failed. Please try again.';
      setMessages(prev => [...prev, errorMessage]);
      onComplete?.({
        success: false,
        error: { type: 'unknown', message: errorMessage },
      });
    } finally {
      setStatus('idle');
    }
  }, [status]);

  return {
    status,
    isModifying: status === 'modifying' || status === 'fixing',
    isCreating: status === 'creating',
    messages,
    command,
    setCommand,
    clearMessages,
    modify,
    create,
    fixError,
    textareaRef,
    messagesEndRef,
  };
}
