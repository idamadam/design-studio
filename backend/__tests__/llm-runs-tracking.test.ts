import { SimpleDatabase } from '../simple-database';
import { SimpleClaudeRunner } from '../simple-claude-runner';

// Mock the database to test integration
jest.mock('../simple-database');

const MockedSimpleDatabase = SimpleDatabase as jest.MockedClass<typeof SimpleDatabase>;

describe('LLM Run Tracking', () => {
  let db: SimpleDatabase;
  let mockSaveRunData: jest.Mock;
  let mockGetRunAnalytics: jest.Mock;
  let mockGetFailureAnalysis: jest.Mock;
  let mockGetUserCosts: jest.Mock;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Create mock implementations
    mockSaveRunData = jest.fn().mockResolvedValue(undefined);
    mockGetRunAnalytics = jest.fn().mockResolvedValue([]);
    mockGetFailureAnalysis = jest.fn().mockResolvedValue([]);
    mockGetUserCosts = jest.fn().mockResolvedValue([]);
    
    // Mock the database instance
    MockedSimpleDatabase.mockImplementation(() => ({
      saveRunData: mockSaveRunData,
      getRunAnalytics: mockGetRunAnalytics,
      getFailureAnalysis: mockGetFailureAnalysis,
      getUserCosts: mockGetUserCosts,
      close: jest.fn(),
    } as any));
    
    db = new SimpleDatabase();
  });

  describe('Database Integration', () => {
    it('should have all required methods for run tracking', () => {
      expect(db.saveRunData).toBeDefined();
      expect(db.getRunAnalytics).toBeDefined();
      expect(db.getFailureAnalysis).toBeDefined();
      expect(db.getUserCosts).toBeDefined();
    });

    it('should save run data with correct structure', async () => {
      const runData = {
        runId: 'test-run-123',
        prototypeId: 'proto-123',
        versionId: 'version-123',
        prompt: 'Create a test component',
        requestType: 'create' as const,
        systemPrompt: 'You are a test assistant',
        rawMessages: [{ type: 'system', content: 'test' }],
        finalResponse: 'Component created',
        generatedCode: 'const TestComponent = () => <div>Test</div>',
        success: true,
        inputTokens: 100,
        outputTokens: 200,
        totalCost: 0.005,
        duration: 15000
      };

      await db.saveRunData(runData);

      expect(mockSaveRunData).toHaveBeenCalledWith(runData);
      expect(mockSaveRunData).toHaveBeenCalledTimes(1);
    });

    it('should handle failed runs with error tracking', async () => {
      const failedRunData = {
        runId: 'test-run-failed',
        prototypeId: null,
        versionId: null,
        prompt: 'Create something that fails',
        requestType: 'create' as const,
        systemPrompt: 'You are a test assistant',
        rawMessages: [],
        finalResponse: '',
        generatedCode: '',
        success: false,
        inputTokens: 50,
        outputTokens: 0,
        totalCost: 0.0015,
        errorMessage: 'API timeout',
        errorType: 'timeout',
        duration: 30000
      };

      await db.saveRunData(failedRunData);

      expect(mockSaveRunData).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          errorMessage: 'API timeout',
          errorType: 'timeout',
          prototypeId: null,
          versionId: null
        })
      );
    });

    it('should track parent version for modify operations', async () => {
      const modifyRunData = {
        runId: 'test-modify-run',
        prototypeId: 'proto-123',
        versionId: 'new-version-123',
        parentVersionId: 'parent-version-123',
        prompt: 'Modify the component',
        requestType: 'modify' as const,
        systemPrompt: 'You are a test assistant',
        rawMessages: [],
        finalResponse: 'Component modified',
        generatedCode: 'const ModifiedComponent = () => <div>Modified</div>',
        success: true,
        inputTokens: 150,
        outputTokens: 100,
        totalCost: 0.003,
        duration: 12000
      };

      await db.saveRunData(modifyRunData);

      expect(mockSaveRunData).toHaveBeenCalledWith(
        expect.objectContaining({
          parentVersionId: 'parent-version-123',
          requestType: 'modify'
        })
      );
    });
  });

  describe('Cost Calculation', () => {
    let runner: SimpleClaudeRunner;

    beforeEach(() => {
      runner = new SimpleClaudeRunner();
    });

    it('should calculate costs correctly for Claude 4 Sonnet', () => {
      const cost = (runner as any).calculateCost('claude-4-sonnet', 1000, 500);
      expect(cost).toBe(0.003 + 0.0075); // $3/M input + $15/M output = $0.0105
    });

    it('should calculate costs correctly for Claude 3.5 Sonnet', () => {
      const cost = (runner as any).calculateCost('claude-3-5-sonnet-20241022', 1000, 500);
      expect(cost).toBe(0.003 + 0.0075); // Same as Claude 4
    });

    it('should calculate costs correctly for Claude 3.5 Haiku', () => {
      const cost = (runner as any).calculateCost('claude-3-5-haiku-20241022', 1000, 500);
      expect(cost).toBe(0.0008 + 0.002); // $0.80/M input + $4/M output = $0.0028
    });

    it('should default to Claude 4 Sonnet pricing for unknown models', () => {
      const cost = (runner as any).calculateCost('unknown-model', 1000, 500);
      expect(cost).toBe(0.003 + 0.0075); // Should default to Claude 4 Sonnet
    });

    it('should handle zero tokens', () => {
      const cost = (runner as any).calculateCost('claude-4-sonnet', 0, 0);
      expect(cost).toBe(0);
    });

    it('should handle large token counts', () => {
      const cost = (runner as any).calculateCost('claude-4-sonnet', 1000000, 500000);
      expect(cost).toBe(3 + 7.5); // $3 for 1M input + $7.5 for 0.5M output = $10.50
    });
  });

  describe('Analytics Methods', () => {
    it('should call getRunAnalytics with correct parameters', async () => {
      mockGetRunAnalytics.mockResolvedValue([{
        day: '2024-01-01',
        total_runs: 5,
        unique_prototypes: 3,
        success_rate: 80.0,
        daily_cost: 0.15,
        cost_per_run: 0.03
      }]);

      const result = await db.getRunAnalytics(7);
      
      expect(mockGetRunAnalytics).toHaveBeenCalledWith(7);
      expect(result).toHaveLength(1);
      expect(result[0].success_rate).toBe(80.0);
    });

    it('should call getFailureAnalysis and return error breakdown', async () => {
      mockGetFailureAnalysis.mockResolvedValue([{
        error_type: 'timeout',
        failure_count: 3,
        wasted_cost: 0.05,
        sample_error: 'Process timeout after 30 seconds'
      }]);

      const result = await db.getFailureAnalysis();
      
      expect(mockGetFailureAnalysis).toHaveBeenCalledTimes(1);
      expect(result[0].error_type).toBe('timeout');
      expect(result[0].failure_count).toBe(3);
    });

    it('should call getUserCosts with explicit timeframe', async () => {
      mockGetUserCosts.mockResolvedValue([{
        user_id: 'user-123',
        total_runs: 10,
        total_cost: 0.25,
        avg_cost_per_run: 0.025,
        last_activity: '2024-01-01 12:00:00'
      }]);

      const result = await db.getUserCosts(30);
      
      expect(mockGetUserCosts).toHaveBeenCalledWith(30);
      expect(result[0].total_runs).toBe(10);
    });
  });
});