import { StreamEvent } from '@/lib/simple-api-client';

export type StreamMessage = string | StreamEvent;

export interface StreamResult {
  success: boolean;
  prototypeId?: string;
  error?: {
    type: 'compilation' | 'runtime' | 'network' | 'unknown';
    message: string;
    technicalDetails?: Record<string, unknown>;
  };
}

/**
 * Creates an event handler for WebSocket streaming that filters noise,
 * deduplicates messages, and tracks compilation flow.
 */
export function createStreamHandler(
  onMessage: (msg: StreamMessage) => void,
  onResult: (result: StreamResult) => void
) {
  const seenMessages = new Set<string>();
  let isInCompilationFlow = false;

  return (event: StreamEvent) => {
    if (event.type === 'output' && event.message) {
      const message = event.message;
      // Skip noisy/duplicate messages
      if (
        message.includes('Starting Claude SDK') ||
        message.includes('Claude SDK completed') ||
        message.includes('Pre-compilation completed') ||
        message.includes('Progress updates in chat') ||
        seenMessages.has(message)
      ) {
        return;
      }
      seenMessages.add(message);
      onMessage(message);
    } else if (event.type === 'error' && event.message) {
      onMessage(`Error: ${event.message}`);
    } else if (event.type.startsWith('compilation_')) {
      // All compilation events flow the same way
      if (event.type === 'compilation_working') {
        isInCompilationFlow = true;
      } else if (event.type === 'compilation_success') {
        isInCompilationFlow = false;
      } else if (event.type === 'compilation_error') {
        onMessage(`Build failed: ${event.technicalDetails?.message || 'Compilation error'}`);
        onResult({
          success: false,
          error: {
            type: 'compilation',
            message: event.technicalDetails?.message || 'Compilation error',
            technicalDetails: event as unknown as Record<string, unknown>,
          },
        });
        return;
      }
      // For working/fixing/retry/success, pass through if we have a message
      if (isInCompilationFlow || event.type === 'compilation_success') {
        onMessage(event);
        return;
      }
      if (event.message) {
        onMessage(event);
      }
    } else if (event.type === 'complete') {
      isInCompilationFlow = false;
      onResult({ success: true, prototypeId: event.id });
    } else if (event.type === 'failed') {
      onResult({
        success: false,
        error: {
          type: 'unknown',
          message: event.error || 'Unknown error',
        },
      });
    }
  };
}
