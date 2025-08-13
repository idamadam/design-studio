# Frontend Architecture Guide

## Overview

Design Studio's frontend uses a **Domain Services + Focused Components** architecture that cleanly separates business logic from UI concerns. This architecture provides excellent maintainability, testability, and developer experience while handling complex real-time streaming workflows.

## Architecture Layers

```
┌─────────────────────────────────────────────────┐
│ Small, Focused React Components                 │
│ (use hooks directly, minimal prop drilling)     │
├─────────────────────────────────────────────────┤
│ Custom React Hooks                              │
│ (bridge domain services to React state)        │
├─────────────────────────────────────────────────┤
│ Domain Services                                 │
│ (pure TypeScript, handles business logic)      │
└─────────────────────────────────────────────────┘
```

## Domain Services Layer

**Location**: `ui/src/lib/services/`  
**Purpose**: Pure TypeScript classes that handle business logic and API interactions  
**Size**: 463 lines across 4 services

### Service Responsibilities

#### PrototypeService (`PrototypeService.ts` - 114 lines)
```typescript
class PrototypeService {
  async modify(prototypeId: string, command: string): Promise<ModificationResult>
  async reload(prototypeId: string): Promise<PrototypeData>
}
```

**Handles**:
- Prototype modification operations via WebSocket streaming
- Real-time progress updates with streaming callbacks
- Compilation error handling and user feedback
- Backend communication timing (respects pre-compilation flow)

#### CreationService (`CreationService.ts` - 109 lines)
```typescript
class CreationService {
  async create(idea: string, onProgress?: CreationProgress): Promise<CreationResult>
  isValidIdea(idea: string): boolean
}
```

**Handles**:
- New prototype creation workflows
- Streaming creation progress with real-time updates
- Creation validation and error handling
- Navigation coordination after successful creation

#### ErrorRecoveryService (`ErrorRecoveryService.ts` - 95 lines)
```typescript
class ErrorRecoveryService {
  async fixError(prototypeId: string, error: Record<string, unknown>, errorType: 'compilation' | 'runtime'): Promise<ErrorRecoveryResult>
  canFixError(error: Record<string, unknown>, errorType: 'compilation' | 'runtime'): boolean
}
```

**Handles**:
- Automated compilation and runtime error fixing
- Error analysis and recovery strategies
- User feedback during recovery attempts
- Integration with existing error workflows

#### VersionHistoryService (`VersionHistoryService.ts` - 140 lines)
```typescript
class VersionHistoryService {
  async switchToVersion(prototypeId: string, versionId: string): Promise<VersionSwitchResult>
  async returnToCurrent(prototype: PrototypeData): Promise<VersionSwitchResult>
  async loadHistoryMetadata(prototypeId: string): Promise<HistoryMetadata>
  showVersionFeedback(operation: 'switch' | 'return'): string
}
```

**Handles**:
- Version navigation and history mode management
- Version validation and availability checking
- User feedback and accessibility announcements
- History metadata loading and caching

### Service Design Patterns

#### Streaming Event Handling
```typescript
async modify(prototypeId: string, command: string, onProgress?: ModificationProgress): Promise<ModificationResult> {
  const messages: string[] = [];
  let result: ModificationResult = { success: false, messages };

  await apiClient.modifyPrototype(prototypeId, command, async (event: StreamEvent) => {
    if (event.type === 'output') {
      messages.push(event.message);
      onProgress?.(event.message);
    } else if (event.type === 'complete') {
      // Backend has already compiled and saved before sending 'complete'
      result = { success: true, messages: [...messages] };
    }
    // Handle other event types...
  });

  return result;
}
```

#### Error Handling and User Feedback
```typescript
} catch (error) {
  const errorMessage = error instanceof Error ? error.message : 'Unknown error';
  return {
    success: false,
    error: { type: 'network', message: errorMessage },
    messages: [errorMessage]
  };
}
```

## React Hooks Layer

**Location**: `ui/src/hooks/`  
**Purpose**: Bridge domain services to React state management  
**Size**: 456 lines across 4 hooks

### Hook Responsibilities

#### usePrototypeModification (`usePrototypeModification.ts` - 105 lines)
```typescript
export function usePrototypeModification() {
  return {
    // State
    isModifying: boolean,
    messages: string[],
    command: string,
    
    // Actions
    modify: (prototypeId: string, command: string) => Promise<void>,
    setCommand: (command: string) => void,
    clearMessages: () => void,
    
    // Refs for UI integration
    textareaRef: React.RefObject<HTMLTextAreaElement>,
    messagesEndRef: React.RefObject<HTMLDivElement>
  };
}
```

**Features**:
- Manages modification state and streaming progress
- Provides UI integration refs for textarea and auto-scroll
- Handles success/error callbacks with UI coordination
- Integrates with iframe reload timing

#### usePrototypeCreation (`usePrototypeCreation.ts` - 107 lines)
```typescript
export function usePrototypeCreation() {
  return {
    // State
    isCreating: boolean,
    messages: string[],
    error: PrototypeCreationState['error'],
    
    // Actions
    createPrototype: (idea: string, onComplete?: Function) => Promise<void>,
    clearMessages: () => void,
    resetCreation: () => void
  };
}
```

**Features**:
- Manages creation workflow state
- Handles streaming progress updates
- Provides completion callbacks for navigation
- Tracks creation errors for recovery workflows

#### useErrorRecovery (`useErrorRecovery.ts` - 99 lines)
```typescript
export function useErrorRecovery() {
  return {
    // State
    isRecovering: boolean,
    recoveryMessages: string[],
    
    // Actions
    attemptFix: (prototypeId: string, error: Record<string, unknown>, errorType: 'compilation' | 'runtime') => Promise<void>
  };
}
```

**Features**:
- Manages error recovery state and progress
- Integrates with existing error handling workflows
- Provides streaming recovery progress updates
- Handles both compilation and runtime errors

#### useVersionHistory (`useVersionHistory.ts` - 145 lines)
```typescript
export function useVersionHistory() {
  return {
    // State
    isInHistoryMode: boolean,
    viewingVersionId: string | null,
    viewingVersionData: VersionMetadata | null,
    isLoading: boolean,
    liveMessage: string,
    
    // Actions
    switchToVersion: (prototypeId: string, versionId: string, prototype: PrototypeData, metadata?: VersionMetadata) => Promise<void>,
    returnToCurrent: (prototype: PrototypeData) => Promise<void>,
    clearHistoryState: () => void
  };
}
```

**Features**:
- Manages complete version navigation state
- Handles debouncing for rapid version switching
- Provides accessibility live messages
- Integrates user feedback and error handling

### Hook Design Patterns

#### Service Integration
```typescript
const service = new ServiceClass();

export function useServiceHook() {
  const [state, setState] = useState(initialState);
  
  const action = useCallback(async (params) => {
    const result = await service.method(params, (progress) => {
      // Stream progress to UI
      setState(prev => ({ ...prev, messages: [...prev.messages, progress] }));
    });
    
    if (result.success) {
      // Handle success
    } else {
      // Handle error
    }
  }, []);
  
  return { state, action };
}
```

#### State Management Best Practices
```typescript
// ✅ Good: Focused state updates
const [isLoading, setIsLoading] = useState(false);
const [messages, setMessages] = useState<string[]>([]);
const [error, setError] = useState<Error | null>(null);

// ✅ Good: Callback composition for complex workflows
const handleAction = useCallback(async (params, onComplete?) => {
  const result = await service.action(params);
  if (result.success) {
    onComplete?.(result);
  }
}, []);

// ❌ Avoid: Overly complex state objects
const [complexState, setComplexState] = useState({ /* many properties */ });
```

## Component Layer

**Location**: `ui/src/components/` and `ui/src/app/`  
**Purpose**: Small, focused React components that use hooks directly  
**Main Component**: Reduced from 522 to 409 lines (22% reduction)

### Component Design Principles

#### Direct Hook Usage
```typescript
// ✅ Components use hooks directly - no prop drilling
function CommandPanel() {
  const { modify, isModifying, messages } = usePrototypeModification();
  const { attemptFix, isRecovering } = useErrorRecovery();
  
  // Component logic using hooks directly
}
```

#### Single Responsibility
```typescript
// ✅ Focused components with clear purpose
function MessageStream() {
  const { messages } = usePrototypeModification();
  return <div>{messages.map(renderMessage)}</div>;
}

function CommandInput() {
  const { command, setCommand, modify } = usePrototypeModification();
  return <form onSubmit={handleSubmit}>{/* input logic */}</form>;
}
```

#### Clean Integration
```typescript
// ✅ Main component orchestrates focused sub-components
function PrototypePage() {
  // Minimal state for UI coordination only
  const [runtimeError, setRuntimeError] = useState(null);
  
  return (
    <div>
      <PrototypeHeader />
      <MessageStream />
      <CommandInput />
      {runtimeError && <ErrorDisplay />}
    </div>
  );
}
```

### Before/After Comparison

#### Before Refactoring (Monolithic Approach)
```typescript
function PrototypePage() {
  // 20+ useState hooks managing interdependent state
  const [messages, setMessages] = useState([]);
  const [isModifying, setIsModifying] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isInHistoryMode, setIsInHistoryMode] = useState(false);
  // ... 16+ more state variables
  
  // Massive event handlers with nested callbacks
  const handleModify = useCallback(async () => {
    // 68 lines of complex logic
    await apiClient.modifyPrototype(id, command, (event) => {
      if (event.type === 'output') {
        setMessages(prev => [...prev, event.message]);
        // Complex state updates scattered throughout
      }
      // ... more nested callbacks
    });
  }, [/* complex dependencies */]);
  
  // 522 lines total with mixed concerns
}
```

#### After Refactoring (Domain Services Approach)
```typescript
function PrototypePage() {
  // Clean hook usage with focused responsibilities
  const { modify, isModifying, messages } = usePrototypeModification();
  const { isCreating, createPrototype } = usePrototypeCreation();
  const { isInHistoryMode, switchToVersion } = useVersionHistory();
  
  // Minimal UI coordination logic
  const handleModify = async (command: string) => {
    await modify(prototypeId, command, (result) => {
      if (result.success) {
        // Simple success handling
      }
    });
  };
  
  // 409 lines focused on UI orchestration
}
```

## Development Workflows

### Adding New Business Logic

1. **Create Domain Service**:
   ```typescript
   // ui/src/lib/services/NewFeatureService.ts
   export class NewFeatureService {
     async performAction(params: ActionParams): Promise<ActionResult> {
       // Pure business logic
     }
   }
   ```

2. **Create React Hook**:
   ```typescript
   // ui/src/hooks/useNewFeature.ts
   export function useNewFeature() {
     // Bridge service to React state
   }
   ```

3. **Use in Components**:
   ```typescript
   function Component() {
     const { action, state } = useNewFeature();
     // Use directly in component
   }
   ```

### Testing Strategies

#### Domain Service Testing
```typescript
// __tests__/services/PrototypeService.test.ts
describe('PrototypeService', () => {
  it('should handle modification streaming correctly', async () => {
    const service = new PrototypeService();
    const onProgress = jest.fn();
    
    const result = await service.modify('id', 'command', onProgress);
    
    expect(result.success).toBe(true);
    expect(onProgress).toHaveBeenCalledWith(expect.any(String));
  });
});
```

#### Hook Testing with React Testing Library
```typescript
// __tests__/hooks/usePrototypeModification.test.ts
import { renderHook } from '@testing-library/react';

describe('usePrototypeModification', () => {
  it('should manage modification state correctly', async () => {
    const { result } = renderHook(() => usePrototypeModification());
    
    await act(async () => {
      await result.current.modify('id', 'command');
    });
    
    expect(result.current.isModifying).toBe(false);
  });
});
```

## Performance Considerations

### Optimized Re-renders
- **Focused State**: Each hook manages only related state, reducing unnecessary re-renders
- **Memoization**: Services are singleton instances, hooks use `useCallback` appropriately
- **Direct Dependencies**: Components depend only on what they actually use

### Memory Management
- **Service Cleanup**: Hooks handle cleanup of streaming connections
- **State Reset**: Provide explicit reset methods for component unmounting
- **Ref Management**: UI integration refs are properly managed in hooks

## Migration Patterns

### From Monolithic to Service-Based

1. **Identify Business Logic Boundaries**:
   - Group related functionality (creation, modification, error recovery)
   - Extract streaming workflows first (most complex)
   - Separate UI coordination from business logic

2. **Extract Services Incrementally**:
   - Start with most isolated functionality
   - Maintain backward compatibility during transition
   - Test each extraction thoroughly

3. **Create Bridging Hooks**:
   - Wrap services with React state management
   - Provide UI integration helpers (refs, callbacks)
   - Handle lifecycle and cleanup properly

4. **Update Components Gradually**:
   - Replace prop drilling with direct hook usage
   - Simplify component responsibility
   - Remove obsolete state management

## Best Practices

### Service Development
- ✅ **Pure Functions**: Services should not depend on React state
- ✅ **Single Responsibility**: Each service handles one business domain
- ✅ **Streaming First**: Design for real-time progress updates
- ✅ **Error Boundaries**: Comprehensive error handling and user feedback
- ✅ **Type Safety**: Strong typing for all parameters and return values

### Hook Development
- ✅ **State Focus**: Manage only related state in each hook
- ✅ **Service Integration**: Provide clean interfaces to services
- ✅ **UI Helpers**: Include refs and utilities for common UI patterns
- ✅ **Cleanup**: Handle component unmounting and connection cleanup
- ✅ **Performance**: Use `useCallback` and `useMemo` appropriately

### Component Development
- ✅ **Direct Usage**: Use hooks directly, avoid prop drilling
- ✅ **Composition**: Build complex UIs from focused components
- ✅ **Minimal State**: Keep only UI coordination state in components
- ✅ **Clear Boundaries**: Each component has a single, clear purpose

## Conclusion

The Domain Services + Focused Components architecture provides:

- **Maintainability**: Clear separation of concerns and focused responsibilities
- **Testability**: Business logic can be tested independently of React
- **Reusability**: Services and hooks can be used across multiple components
- **Developer Experience**: Smaller, focused files that are easier to understand and modify
- **Scalability**: Architecture scales well as new features are added

This architecture successfully reduced the main component by 22% while extracting 919 lines of business logic into properly organized, testable modules. The result is a codebase that's more maintainable, performant, and enjoyable to work with.