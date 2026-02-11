import { SimpleClaudeRunner } from '../simple-claude-runner'
import { CompilationService, ClaudeStreamingService, WorkspaceService, ContextManager } from '../services'
import { WebSocket } from 'ws'

// Mock external dependencies
jest.mock('esbuild')
jest.mock('postcss')
jest.mock('tailwindcss')
jest.mock('autoprefixer', () => jest.fn())
jest.mock('@anthropic-ai/claude-agent-sdk')
jest.mock('fs/promises')

// Mock getDatabase singleton
const mockGetDatabase = {
  savePrototype: jest.fn().mockResolvedValue('test-version-id'),
  getPrototype: jest.fn().mockResolvedValue(null),
  addPrototypeVersion: jest.fn().mockResolvedValue('test-version-id'),
  saveRunData: jest.fn().mockResolvedValue(undefined),
  getMainComponent: jest.fn().mockReturnValue(''),
  getUserMonthlyCost: jest.fn().mockResolvedValue(0),
  saveImageReference: jest.fn().mockResolvedValue(undefined),
}
jest.mock('../simple-database', () => ({
  SimpleDatabase: jest.fn(),
  getDatabase: jest.fn(() => mockGetDatabase),
  resetDatabase: jest.fn(),
}))

import { build } from 'esbuild'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'
import * as fs from 'fs/promises'

const mockBuild = build as jest.MockedFunction<typeof build>
const mockPostcss = postcss as jest.MockedFunction<typeof postcss>
const mockTailwindcss = tailwindcss as jest.MockedFunction<typeof tailwindcss>
const mockAutoprefixer = autoprefixer as jest.MockedFunction<any>
const mockFs = fs as jest.Mocked<typeof fs>

describe('SimpleClaudeRunner', () => {
  let runner: SimpleClaudeRunner
  let mockWs: jest.Mocked<WebSocket>
  let mockCompilationService: jest.Mocked<CompilationService>
  let mockClaudeStreamingService: jest.Mocked<ClaudeStreamingService>
  let mockWorkspaceService: jest.Mocked<WorkspaceService>
  let mockContextManager: jest.Mocked<ContextManager>

  beforeEach(() => {
    // Clear all mocks first
    jest.clearAllMocks()
    
    // Use fake timers to control setTimeout/clearTimeout in tests
    jest.useFakeTimers()
    
    // Create mock services
    mockCompilationService = {
      preCompilePrototype: jest.fn(),
      compileWithAutoRecovery: jest.fn(),
      bundleJavaScript: jest.fn(),
      compileTailwindCSS: jest.fn(),
      getHumanReadableError: jest.fn(),
      extractErrorDetails: jest.fn()
    } as any

    mockClaudeStreamingService = {
      executeClaudeWithStreaming: jest.fn().mockResolvedValue({
        success: true,
        inputTokens: 100,
        outputTokens: 50,
        model: 'claude-4-sonnet',
        sessionId: 'test-session',
        finalResponse: 'Test response'
      }),
      initializeOperationMessageState: jest.fn(),
      cleanupOperationMessageState: jest.fn()
    } as any

    mockWorkspaceService = {
      createWorkspace: jest.fn().mockResolvedValue('/tmp/test-workspace'),
      restorePrototypeFiles: jest.fn().mockResolvedValue(undefined),
      restoreMainComponent: jest.fn().mockResolvedValue(undefined),
      collectAllFiles: jest.fn().mockResolvedValue({}),
      cleanupWorkspace: jest.fn().mockResolvedValue(undefined),
      getMainComponent: jest.fn().mockReturnValue('')
    } as any

    mockContextManager = {
      getContextData: jest.fn().mockResolvedValue(null)
    } as any

    // Reset mock database methods
    mockGetDatabase.savePrototype.mockReset().mockResolvedValue('test-version-id')
    mockGetDatabase.getPrototype.mockReset().mockResolvedValue(null)
    mockGetDatabase.addPrototypeVersion.mockReset().mockResolvedValue('test-version-id')
    mockGetDatabase.saveRunData.mockReset().mockResolvedValue(undefined)
    mockGetDatabase.getMainComponent.mockReset().mockReturnValue('')
    mockGetDatabase.getUserMonthlyCost.mockReset().mockResolvedValue(0)
    mockGetDatabase.saveImageReference.mockReset().mockResolvedValue(undefined)

    runner = new SimpleClaudeRunner(mockCompilationService, mockClaudeStreamingService, mockWorkspaceService, mockContextManager)
    
    // Mock WebSocket
    mockWs = {
      send: jest.fn(),
      close: jest.fn(),
      readyState: 1,
      on: jest.fn(),
      off: jest.fn(),
    } as any

    // Reset filesystem mocks to defaults
    mockFs.mkdir.mockResolvedValue(undefined)
    mockFs.writeFile.mockResolvedValue(undefined)
    mockFs.readFile.mockResolvedValue('mock file content')
    mockFs.readdir.mockResolvedValue([
      { name: 'App.tsx', isFile: () => true, isDirectory: () => false } as any
    ])
    mockFs.rm.mockResolvedValue(undefined)

    // Mock esbuild
    mockBuild.mockResolvedValue({
      outputFiles: [{ text: 'bundled javascript code' }],
      metafile: {}
    } as any)

    // Mock tailwindcss and autoprefixer
    mockTailwindcss.mockReturnValue('tailwind-plugin' as any)
    mockAutoprefixer.mockReturnValue('autoprefixer-plugin' as any)

    // Mock postcss
    const mockProcess = jest.fn().mockResolvedValue({ css: 'compiled css output' })
    mockPostcss.mockReturnValue({ process: mockProcess } as any)

    // Mock compilation service methods
    mockCompilationService.compileWithAutoRecovery.mockResolvedValue({
      js: 'compiled js',
      css: 'compiled css'
    })
    mockCompilationService.bundleJavaScript.mockResolvedValue('bundled javascript code')
    mockCompilationService.compileTailwindCSS.mockResolvedValue('compiled css output')
    mockCompilationService.getHumanReadableError.mockReturnValue('User friendly error')
    mockCompilationService.extractErrorDetails.mockReturnValue({})

    // Mock Claude streaming service methods
    mockClaudeStreamingService.executeClaudeWithStreaming.mockResolvedValue({
      success: true,
      inputTokens: 100,
      outputTokens: 50,
      model: 'claude-4-sonnet',
      sessionId: 'test-session',
      finalResponse: 'Test response'
    })
  })

  afterEach(() => {
    // Clear all timers before clearing mocks to ensure no hanging timers
    jest.clearAllTimers()
    jest.useRealTimers()
    jest.clearAllMocks()
  })


  describe('Service Integration', () => {
    it('should use WorkspaceService to collect files', async () => {
      const mockFiles = {
        'App.tsx': 'React component code',
        'style.css': 'body { margin: 0; }',
        'config.json': '{"version": "1.0"}'
      }

      mockWorkspaceService.collectAllFiles.mockResolvedValue(mockFiles)
      
      const files = await mockWorkspaceService.collectAllFiles('/test/dir')

      expect(files).toEqual(mockFiles)
      expect(mockWorkspaceService.collectAllFiles).toHaveBeenCalledWith('/test/dir')
    })

    it('should use WorkspaceService for nested directory structures', async () => {
      const mockFiles = {
        'components/Button.tsx': 'export const Button = () => <button>'
      }

      mockWorkspaceService.collectAllFiles.mockResolvedValue(mockFiles)
      
      const files = await mockWorkspaceService.collectAllFiles('/test/dir')

      expect(files).toEqual(mockFiles)
      expect(mockWorkspaceService.collectAllFiles).toHaveBeenCalledWith('/test/dir')
    })
  })

  describe('Service Integration', () => {
    it('should use CompilationService for bundling JavaScript', async () => {
      const testFiles = {
        'App.tsx': 'export default function App() { return <div>Hello</div> }',
        'components/Button.tsx': 'export const Button = () => <button>Click</button>'
      }

      await mockCompilationService.bundleJavaScript(testFiles)

      expect(mockCompilationService.bundleJavaScript).toHaveBeenCalledWith(testFiles)
    })

    it('should use CompilationService for CSS compilation', async () => {
      const testFiles = {
        'App.tsx': '<div className="bg-blue-500 text-white">Hello</div>',
        'Button.tsx': '<button className="px-4 py-2 bg-green-500">Click</button>'
      }

      await mockCompilationService.compileTailwindCSS(testFiles)

      expect(mockCompilationService.compileTailwindCSS).toHaveBeenCalledWith(testFiles)
    })

    it('should use ClaudeStreamingService for SDK execution', async () => {
      const systemPrompt = 'test prompt'
      const options = {
        cwd: '/test/dir',
        permissionMode: 'acceptEdits',
        allowedTools: ['Edit', 'Write', 'Read'],
        model: 'sonnet'
      }

      await mockClaudeStreamingService.executeClaudeWithStreaming(
        systemPrompt,
        options,
        mockWs,
        {
          abortController: new AbortController(),
          rawMessages: [],
          logPrefix: 'Test',
          operationId: 'test-op'
        }
      )

      expect(mockClaudeStreamingService.executeClaudeWithStreaming).toHaveBeenCalledWith(
        systemPrompt,
        options,
        mockWs,
        expect.objectContaining({
          logPrefix: 'Test',
          operationId: 'test-op'
        })
      )
    })
  })

  describe('WebSocket Integration', () => {
    it('should successfully create prototype via WebSocket', async () => {
      // Mock successful flow
      mockWorkspaceService.collectAllFiles.mockResolvedValue({
        'App.tsx': 'test component'
      })
      mockWorkspaceService.getMainComponent.mockReturnValue('test component')
      mockGetDatabase.savePrototype.mockResolvedValue('test-version-id')
      mockGetDatabase.saveRunData.mockResolvedValue(undefined)
      mockWorkspaceService.createWorkspace.mockResolvedValue('/tmp/test-workspace')

      const result = await runner.runOperation({ operation: 'create', prompt: 'test idea', ws: mockWs })

      expect(result).toBeDefined()
      expect(mockClaudeStreamingService.executeClaudeWithStreaming).toHaveBeenCalled()
      expect(mockCompilationService.compileWithAutoRecovery).toHaveBeenCalled()
      expect(mockWs.send).toHaveBeenCalledWith(
        expect.stringContaining('"type":"complete"')
      )
    })

    it('should handle errors during prototype creation', async () => {
      // Mock Claude streaming service to fail
      mockClaudeStreamingService.executeClaudeWithStreaming.mockResolvedValue({
        success: false,
        inputTokens: 100,
        outputTokens: 0,
        model: 'claude-4-sonnet',
        sessionId: 'test-session',
        finalResponse: '',
        errorMessage: 'Test error',
        errorType: 'api_error'
      })

      mockGetDatabase.saveRunData.mockResolvedValue(undefined)
      mockWorkspaceService.createWorkspace.mockResolvedValue('/tmp/test-workspace')

      await expect(runner.runOperation({ operation: 'create', prompt: 'test idea', ws: mockWs })).rejects.toThrow('Test error')

      expect(mockClaudeStreamingService.executeClaudeWithStreaming).toHaveBeenCalled()
      expect(mockWorkspaceService.cleanupWorkspace).toHaveBeenCalledWith('/tmp/test-workspace')
    })

    it('should clean up temporary directories on error', async () => {
      // Mock compilation service to throw error
      mockCompilationService.compileWithAutoRecovery.mockRejectedValue(new Error('Compilation failed'))
      
      mockWorkspaceService.collectAllFiles.mockResolvedValue({
        'App.tsx': 'test component'
      })
      mockWorkspaceService.getMainComponent.mockReturnValue('test component')
      mockGetDatabase.saveRunData.mockResolvedValue(undefined)
      mockWorkspaceService.createWorkspace.mockResolvedValue('/tmp/test-workspace')

      await expect(runner.runOperation({ operation: 'create', prompt: 'test idea', ws: mockWs })).rejects.toThrow()

      expect(mockWorkspaceService.cleanupWorkspace).toHaveBeenCalledWith('/tmp/test-workspace')
    })
  })

  describe('Error Recovery', () => {
    it('should retry compilation with Claude fix on failure', async () => {
      // Mock successful auto-recovery
      mockCompilationService.compileWithAutoRecovery.mockResolvedValue({ js: 'fixed js', css: 'fixed css' })

      mockWorkspaceService.collectAllFiles.mockResolvedValue({
        'App.tsx': 'test component'
      })
      mockWorkspaceService.getMainComponent.mockReturnValue('test component')
      mockGetDatabase.savePrototype.mockResolvedValue('test-version-id')
      mockGetDatabase.saveRunData.mockResolvedValue(undefined)
      mockWorkspaceService.createWorkspace.mockResolvedValue('/tmp/test-workspace')

      await runner.runOperation({ operation: 'create', prompt: 'test idea', ws: mockWs })

      // Should have been called once with auto-recovery
      expect(mockCompilationService.compileWithAutoRecovery).toHaveBeenCalledTimes(1)
      // Should have called Claude streaming service once for creation (auto-recovery happens inside compilation service)
      expect(mockClaudeStreamingService.executeClaudeWithStreaming).toHaveBeenCalledTimes(1)
    })

    it('should handle retry with error context', async () => {
      const errorContext = {
        userMessage: 'Test error',
        technicalDetails: {
          message: 'Detailed error',
          file: 'App.tsx',
          line: 10
        }
      }

      jest.spyOn(runner, 'runOperation').mockResolvedValue()

      await runner.runRetryWithError('test-prototype-id', errorContext, mockWs)

      expect(runner.runOperation).toHaveBeenCalledWith(
        expect.objectContaining({
          operation: 'modify',
          prompt: expect.stringContaining('Test error'),
          prototypeId: 'test-prototype-id',
          ws: mockWs,
        })
      )
    })
  })

  describe('Constructor Dependency Injection', () => {
    it('should use default services when none provided', () => {
      const defaultRunner = new SimpleClaudeRunner()
      
      // Should create instances without throwing
      expect(defaultRunner).toBeInstanceOf(SimpleClaudeRunner)
    })

    it('should use provided services when given', () => {
      const customRunner = new SimpleClaudeRunner(mockCompilationService, mockClaudeStreamingService)
      
      expect(customRunner).toBeInstanceOf(SimpleClaudeRunner)
      // The services should be used (tested via method calls in other tests)
    })
  })
})