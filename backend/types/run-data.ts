export interface RunData {
  runId: string;
  prototypeId: string | null;
  versionId: string | null;
  parentVersionId?: string | null;
  prompt: string;
  requestType: 'create' | 'modify';
  systemPrompt: string;
  rawMessages: any[];
  finalResponse: string;
  generatedCode: string;
  success: boolean;
  inputTokens: number;
  outputTokens: number;
  totalCost: number;
  userId?: string | null;
  sessionId?: string | null;
  provider?: string;
  model?: string;
  duration: number;
  compilationDuration?: number;
  errorMessage?: string;
  errorType?: string;
  generatedFilesCount?: number;
  generatedFilesPaths?: string[];
  compiledJsSize?: number;
  compiledCssSize?: number;
}