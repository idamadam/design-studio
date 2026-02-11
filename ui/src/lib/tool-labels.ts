import { 
  FileText, FilePlus, FileEdit, Files, 
  Search, FolderSearch, FolderOpen,
  ListTodo, Globe, SearchCode,
  type LucideIcon
} from 'lucide-react';

// Icon mapping for each tool type
export const toolIcons: Record<string, LucideIcon> = {
  'Read': FileText,
  'Write': FilePlus,
  'Edit': FileEdit,
  'MultiEdit': Files,
  'Grep': Search,
  'Glob': FolderSearch,
  'LS': FolderOpen,
  'TodoWrite': ListTodo,
  'WebFetch': Globe,
  'WebSearch': SearchCode
};

// Human-friendly labels for Claude's tools
const toolLabels: Record<string, string> = {
  'Read': 'Reading files',
  'Write': 'Creating file', 
  'Edit': 'Updating code',
  'MultiEdit': 'Refactoring code',
  'Grep': 'Searching code',
  'Glob': 'Finding files',
  'LS': 'Exploring project',
  'TodoWrite': 'Planning steps',
  'WebFetch': 'Getting reference',
  'WebSearch': 'Researching'
};

// Tool categories for smart grouping
const toolCategories = {
  codeWork: ['Edit', 'MultiEdit', 'Write'],
  exploration: ['Read', 'LS', 'Grep', 'Glob'],
  planning: ['TodoWrite'],
  research: ['WebFetch', 'WebSearch']
};

export function getToolLabel(toolName: string): string {
  return toolLabels[toolName] || `Working with ${toolName.toLowerCase()}`;
}

export function getToolIcon(toolName: string): LucideIcon | null {
  return toolIcons[toolName] || null;
}

// Get semantic color class for TodoWrite states
export function getTodoWriteColorClass(input?: Record<string, unknown>): string {
  if (!input?.todos) return 'text-neutral-500'; // Default state
  
  const todos = input.todos as Array<{
    status: 'pending' | 'in_progress' | 'completed';
    content: string;
  }>;
  
  const completed = todos.filter(t => t.status === 'completed').length;
  const inProgress = todos.filter(t => t.status === 'in_progress').length;
  const total = todos.length;
  
  if (completed === total) return 'text-green-600'; // All complete
  if (inProgress > 0) return 'text-amber-500'; // Working
  if (completed > 0) return 'text-green-400'; // Progress
  return 'text-neutral-500'; // Created
}

function simplifyTaskName(task: string): string {
  // Shorten common task patterns
  if (task.toLowerCase().includes('read') || task.toLowerCase().includes('analyze')) 
    return 'analyzing code';
  if (task.toLowerCase().includes('update') || task.toLowerCase().includes('modify')) 
    return 'making changes';
  if (task.toLowerCase().includes('test')) 
    return 'testing changes';
  
  // Truncate long tasks
  return task;
}

function getTodoWriteMessage(input?: Record<string, unknown>): string {
  if (!input?.todos) return 'Planning steps';
  
  const todos = input.todos as Array<{
    status: 'pending' | 'in_progress' | 'completed';
    content: string;
  }>;
  
  // Count status changes
  const completed = todos.filter(t => t.status === 'completed').length;
  const inProgress = todos.filter(t => t.status === 'in_progress').length;
  const total = todos.length;
  
  // Generate appropriate message
  if (completed === 0 && inProgress === 0) {
    return `Created task plan with ${total} steps`;
  }
  
  if (completed === total) {
    return 'All tasks completed';
  }
  
  if (inProgress > 0) {
    const task = todos.find(t => t.status === 'in_progress');
    return `Working on: ${simplifyTaskName(task?.content || 'task')}`;
  }
  
  if (completed > 3) {
    return `Completed ${completed} of ${total} tasks`;
  }
  
  return `Progress: ${completed}/${total} tasks done`;
}

export function getToolLabelWithFile(toolName: string, input?: Record<string, unknown>): string {
  // Special handling for TodoWrite
  if (toolName === 'TodoWrite') {
    return getTodoWriteMessage(input);
  }
  
  // If there's a file_path in the input, extract and show the filename
  if (input?.file_path && typeof input.file_path === 'string') {
    const filename = input.file_path.split('/').pop() || 'file';
    
    switch(toolName) {
      case 'Write': return `Creating ${filename}`;
      case 'Edit': 
      case 'MultiEdit': return `Updating ${filename}`;
      case 'Read': return `Reading ${filename}`;
      default: return `${getToolLabel(toolName)} ${filename}`;
    }
  }
  
  // Fallback to generic label if no file path
  return getToolLabel(toolName);
}

export function getActivitySummary(tools: string[]): string {
  if (tools.length === 0) return '';
  if (tools.length === 1) return getToolLabel(tools[0]);

  // Categorize tools
  const categories = {
    codeWork: tools.filter(tool => toolCategories.codeWork.includes(tool)),
    exploration: tools.filter(tool => toolCategories.exploration.includes(tool)),
    planning: tools.filter(tool => toolCategories.planning.includes(tool)),
    research: tools.filter(tool => toolCategories.research.includes(tool))
  };

  // Generate smart summary based on categories
  if (categories.codeWork.length > 0 && categories.exploration.length > 0) {
    return 'Exploring and updating code';
  }
  if (categories.codeWork.length > 1) {
    return 'Working on code changes';
  }
  if (categories.exploration.length > 1) {
    return 'Exploring project structure';
  }
  if (categories.research.length > 0) {
    return 'Researching solution';
  }
  if (categories.planning.length > 0) {
    return 'Planning steps';
  }

  // Fallback to last tool
  return getToolLabel(tools[tools.length - 1]);
}

export function shouldShowExpanded(tools: string[]): boolean {
  return tools.length > 1;
}