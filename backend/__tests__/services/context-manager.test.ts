import { ContextManager } from '../../services/context-manager';

// Mock the database methods
const mockGetVersionCount = jest.fn();
const mockGetFirstRun = jest.fn();
const mockGetRecentRunsForContext = jest.fn();
const mockClose = jest.fn();

// Mock the SimpleDatabase module with the specific methods
jest.mock('../../simple-database', () => ({
  SimpleDatabase: jest.fn().mockImplementation(() => ({
    getVersionCount: mockGetVersionCount,
    getFirstRun: mockGetFirstRun,
    getRecentRunsForContext: mockGetRecentRunsForContext,
    close: mockClose
  }))
}));

describe('ContextManager', () => {
  let contextManager: ContextManager;

  beforeEach(() => {
    // Reset environment variables
    delete process.env.CONTEXT_WINDOW_SIZE;
    
    // Create ContextManager instance (no database dependency)
    contextManager = new ContextManager();
    
    // Clear all mocks
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getContextData', () => {
    const prototypeId = 'test-prototype-id';

    it('should return null when no versions exist', async () => {
      mockGetVersionCount.mockResolvedValue(0);

      const result = await contextManager.getContextData(prototypeId);

      expect(result).toBeNull();
      expect(mockGetVersionCount).toHaveBeenCalledWith(prototypeId);
      expect(mockGetFirstRun).not.toHaveBeenCalled();
      expect(mockGetRecentRunsForContext).not.toHaveBeenCalled();
    });

    it('should return null when context window size is 0', async () => {
      process.env.CONTEXT_WINDOW_SIZE = '0';
      contextManager = new ContextManager(); // Recreate with new env
      
      mockGetVersionCount.mockResolvedValue(5);

      const result = await contextManager.getContextData(prototypeId);

      expect(result).toBeNull();
      expect(mockGetVersionCount).toHaveBeenCalledWith(prototypeId);
      expect(mockClose).toHaveBeenCalled();
    });

    it('should fetch and return context data successfully', async () => {
      const mockOriginRun = {
        version_number: 1,
        prompt: 'Create a hello world app',
        success: true,
        final_response: 'Created a simple Hello World React component'
      };

      const mockRecentRuns = [
        {
          version_number: 3,
          prompt: 'Add a button',
          success: true,
          final_response: 'Added an interactive button component'
        },
        {
          version_number: 2,
          prompt: 'Change the color to blue',
          success: true,
          final_response: 'Updated styling with blue color scheme'
        }
      ];

      mockGetVersionCount.mockResolvedValue(3);
      mockGetFirstRun.mockResolvedValue(mockOriginRun);
      mockGetRecentRunsForContext.mockResolvedValue(mockRecentRuns);

      const result = await contextManager.getContextData(prototypeId);

      expect(result).toEqual({
        originRun: mockOriginRun,
        recentRuns: mockRecentRuns,
        totalVersions: 3,
        estimatedTokens: expect.any(Number)
      });

      expect(mockGetVersionCount).toHaveBeenCalledWith(prototypeId);
      expect(mockGetFirstRun).toHaveBeenCalledWith(prototypeId);
      expect(mockGetRecentRunsForContext).toHaveBeenCalledWith(prototypeId, 15); // default window size
      expect(mockClose).toHaveBeenCalled();
    });

    it('should use custom context window size from environment', async () => {
      process.env.CONTEXT_WINDOW_SIZE = '25';
      contextManager = new ContextManager(); // Recreate with new env

      mockGetVersionCount.mockResolvedValue(10);
      mockGetFirstRun.mockResolvedValue({
        version_number: 1,
        prompt: 'test',
        success: true,
        final_response: 'test response'
      });
      mockGetRecentRunsForContext.mockResolvedValue([]);

      await contextManager.getContextData(prototypeId);

      expect(mockGetRecentRunsForContext).toHaveBeenCalledWith(prototypeId, 25);
    });

    it('should handle database errors gracefully', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      mockGetVersionCount.mockRejectedValue(new Error('Database connection failed'));

      const result = await contextManager.getContextData(prototypeId);

      expect(result).toBeNull();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '❌ [Context] Failed to fetch context for prototype',
        prototypeId,
        ':',
        expect.any(Error)
      );

      consoleErrorSpy.mockRestore();
    });

    it('should calculate token estimation correctly', async () => {
      const mockOriginRun = {
        version_number: 1,
        prompt: 'short',
        success: true,
        final_response: 'short response'
      };

      mockGetVersionCount.mockResolvedValue(1);
      mockGetFirstRun.mockResolvedValue(mockOriginRun);
      mockGetRecentRunsForContext.mockResolvedValue([]);

      const result = await contextManager.getContextData(prototypeId);

      expect(result?.estimatedTokens).toBeGreaterThan(0);
      // Token count should be roughly total context size divided by 3.3
      const originSize = JSON.stringify(mockOriginRun).length;
      const recentSize = JSON.stringify([]).length;
      const contextSize = originSize + recentSize;
      const expectedTokens = Math.ceil(contextSize / 3.3);
      expect(result?.estimatedTokens).toBe(expectedTokens);
    });

    it('should handle missing origin run gracefully', async () => {
      mockGetVersionCount.mockResolvedValue(2);
      mockGetFirstRun.mockResolvedValue(null);
      mockGetRecentRunsForContext.mockResolvedValue([]);

      const result = await contextManager.getContextData(prototypeId);

      expect(result).toEqual({
        originRun: null,
        recentRuns: [],
        totalVersions: 2,
        estimatedTokens: expect.any(Number)
      });
    });
  });
});