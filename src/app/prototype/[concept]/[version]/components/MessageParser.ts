export interface ClaudeResultMessage {
  type: "result";
  subtype: "success" | "error";
  is_error: boolean;
  duration_ms: number;
  duration_api_ms: number;
  num_turns: number;
  result: string;
  session_id: string;
  total_cost_usd: number;
  usage: {
    input_tokens: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
    output_tokens: number;
    server_tool_use?: {
      web_search_requests: number;
    };
    service_tier?: string;
  };
}

export interface ClaudeToolMessage {
  type: "user";
  message: {
    role: "user";
    content: Array<{
      tool_use_id: string;
      type: "tool_result";
      content: string;
    }>;
  };
  parent_tool_use_id?: string | null;
  session_id: string;
}

export interface ClaudeAssistantMessage {
  type: "assistant";
  message: {
    id: string;
    type: "message";
    role: "assistant";
    model: string;
    content: Array<{
      type: "tool_use";
      id: string;
      name: string;
      input: any;
    } | {
      type: "text";
      text: string;
    }>;
    stop_reason: string | null;
    stop_sequence: string | null;
    usage: {
      input_tokens: number;
      cache_creation_input_tokens?: number;
      cache_read_input_tokens?: number;
      output_tokens: number;
      service_tier?: string;
    };
  };
  parent_tool_use_id?: string | null;
  session_id: string;
}

export interface ParsedClaudeMessage {
  id: string;
  type: 'claude-result' | 'claude-tool' | 'claude-assistant' | 'claude-todo' | 'raw-output';
  originalType: 'stdout' | 'stderr' | 'assistant' | 'user';
  content: string;
  toolUse?: {
    name: string;
    input: any;
    id: string;
  };
  metadata?: {
    duration_ms?: number;
    duration_api_ms?: number;
    total_cost_usd?: number;
    tokens?: {
      input: number;
      output: number;
      cache_creation?: number;
      cache_read?: number;
    };
    session_id?: string;
    num_turns?: number;
    tool_use_id?: string;
    subtype?: "success" | "error";
    is_error?: boolean;
    model?: string;
    message_id?: string;
  };
  timestamp: Date;
  status: 'sending' | 'sent' | 'error';
}

export class MessageParser {
  static parseClaudeOutput(content: string, originalType: 'stdout' | 'stderr' | 'assistant' | 'user'): ParsedClaudeMessage | null {
    // For assistant and user messages, pass them through as-is initially
    if (originalType === 'assistant' || originalType === 'user') {
      return {
        id: `${Date.now()}-${originalType}`,
        type: originalType === 'assistant' ? 'claude-assistant' : 'raw-output',
        originalType,
        content,
        timestamp: new Date(),
        status: 'sent'
      };
    }

    // Try to parse JSON from stdout/stderr
    try {
      const parsed = JSON.parse(content.trim());
      
      // Handle Claude result messages
      if (parsed.type === 'result') {
        const resultMsg = parsed as ClaudeResultMessage;
        return {
          id: `${Date.now()}-result`,
          type: 'claude-result',
          originalType,
          content: resultMsg.result,
          metadata: {
            duration_ms: resultMsg.duration_ms,
            duration_api_ms: resultMsg.duration_api_ms,
            total_cost_usd: resultMsg.total_cost_usd,
            tokens: {
              input: resultMsg.usage.input_tokens,
              output: resultMsg.usage.output_tokens,
              cache_creation: resultMsg.usage.cache_creation_input_tokens,
              cache_read: resultMsg.usage.cache_read_input_tokens,
            },
            session_id: resultMsg.session_id,
            num_turns: resultMsg.num_turns,
            subtype: resultMsg.subtype,
            is_error: resultMsg.is_error,
          },
          timestamp: new Date(),
          status: 'sent'
        };
      }
      
      // Handle Claude assistant messages with tool use
      if (parsed.type === 'assistant' && parsed.message) {
        const assistantMsg = parsed as ClaudeAssistantMessage;
        const message = assistantMsg.message;
        
        // Check if this is a TodoWrite tool use
        const toolUseContent = message.content.find(c => c.type === 'tool_use');
        if (toolUseContent && toolUseContent.name === 'TodoWrite') {
          return {
            id: `${Date.now()}-todo`,
            type: 'claude-todo',
            originalType,
            content: 'Updated todo list',
            toolUse: {
              name: toolUseContent.name,
              input: toolUseContent.input,
              id: toolUseContent.id
            },
            metadata: {
              session_id: assistantMsg.session_id,
              message_id: message.id,
              model: message.model,
              tokens: {
                input: message.usage.input_tokens,
                output: message.usage.output_tokens,
                cache_creation: message.usage.cache_creation_input_tokens,
                cache_read: message.usage.cache_read_input_tokens,
              }
            },
            timestamp: new Date(),
            status: 'sent'
          };
        }
        
        // Handle other tool uses or text content
        const textContent = message.content.find(c => c.type === 'text');
        return {
          id: `${Date.now()}-assistant`,
          type: 'claude-assistant',
          originalType,
          content: textContent?.text || 'Assistant message',
          toolUse: toolUseContent ? {
            name: toolUseContent.name,
            input: toolUseContent.input,
            id: toolUseContent.id
          } : undefined,
          metadata: {
            session_id: assistantMsg.session_id,
            message_id: message.id,
            model: message.model,
            tokens: {
              input: message.usage.input_tokens,
              output: message.usage.output_tokens,
              cache_creation: message.usage.cache_creation_input_tokens,
              cache_read: message.usage.cache_read_input_tokens,
            }
          },
          timestamp: new Date(),
          status: 'sent'
        };
      }
      
      // Handle Claude tool result messages
      if (parsed.type === 'user' && parsed.message?.content) {
        const toolMsg = parsed as ClaudeToolMessage;
        const toolContent = toolMsg.message.content[0];
        
        return {
          id: `${Date.now()}-tool`,
          type: 'claude-tool',
          originalType,
          content: toolContent.content,
          metadata: {
            tool_use_id: toolContent.tool_use_id,
            session_id: toolMsg.session_id,
          },
          timestamp: new Date(),
          status: 'sent'
        };
      }
      
      // If it's JSON but not a recognized Claude message, treat as raw
      return {
        id: `${Date.now()}-raw`,
        type: 'raw-output',
        originalType,
        content,
        timestamp: new Date(),
        status: 'sent'
      };
      
    } catch {
      // Not JSON, treat as raw output
      return {
        id: `${Date.now()}-raw`,
        type: 'raw-output',
        originalType,
        content,
        timestamp: new Date(),
        status: 'sent'
      };
    }
  }

  static formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}m ${seconds}s`;
  }

  static formatCost(usd: number): string {
    if (usd < 0.01) return `$${(usd * 100).toFixed(2)}¢`;
    return `$${usd.toFixed(3)}`;
  }

  static formatTokens(tokens: { input: number; output: number; cache_creation?: number; cache_read?: number }): string {
    const parts = [];
    if (tokens.input) parts.push(`${tokens.input} in`);
    if (tokens.output) parts.push(`${tokens.output} out`);
    if (tokens.cache_read) parts.push(`${tokens.cache_read} cache`);
    return parts.join(' • ');
  }

  static formatTodos(todos: any[]): string {
    const completed = todos.filter(t => t.status === 'completed').length;
    const total = todos.length;
    return `${completed}/${total} completed`;
    }
}