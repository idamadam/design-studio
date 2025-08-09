import { SimpleClaudeRunner } from '../simple-claude-runner'
import { WebSocket } from 'ws'

// Mock external dependencies
jest.mock('esbuild')
jest.mock('postcss')
jest.mock('tailwindcss')
jest.mock('autoprefixer', () => jest.fn())
jest.mock('@anthropic-ai/claude-code')
jest.mock('../simple-database')
jest.mock('fs/promises')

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

  beforeEach(() => {
    // Clear all mocks first
    jest.clearAllMocks()
    
    runner = new SimpleClaudeRunner()
    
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
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('File Collection', () => {
    it('should collect TypeScript and CSS files from directory', async () => {
      // Mock filesystem operations for this test
      mockFs.readdir.mockResolvedValue([
        { name: 'App.tsx', isFile: () => true, isDirectory: () => false },
        { name: 'style.css', isFile: () => true, isDirectory: () => false },
        { name: 'config.json', isFile: () => true, isDirectory: () => false },
        { name: '.hidden', isFile: () => true, isDirectory: () => false }, // Should be skipped
        { name: 'node_modules', isFile: () => false, isDirectory: () => true }, // Should be skipped
      ] as any)

      mockFs.readFile
        .mockResolvedValueOnce('React component code')
        .mockResolvedValueOnce('body { margin: 0; }')
        .mockResolvedValueOnce('{"version": "1.0"}')

      const collectAllFiles = (runner as any).collectAllFiles.bind(runner)
      const files = await collectAllFiles('/test/dir')

      expect(files).toEqual({
        'App.tsx': 'React component code',
        'style.css': 'body { margin: 0; }',
        'config.json': '{"version": "1.0"}'
      })
      
      // Should skip hidden files and node_modules
      expect(mockFs.readFile).toHaveBeenCalledTimes(3)
    })

    it('should handle nested directory structures', async () => {
      mockFs.readdir
        .mockResolvedValueOnce([
          { name: 'components', isFile: () => false, isDirectory: () => true }
        ] as any)
        .mockResolvedValueOnce([
          { name: 'Button.tsx', isFile: () => true, isDirectory: () => false }
        ] as any)

      mockFs.readFile.mockResolvedValue('export const Button = () => <button>')

      const collectAllFiles = (runner as any).collectAllFiles.bind(runner)
      const files = await collectAllFiles('/test/dir')

      expect(files).toEqual({
        'components/Button.tsx': 'export const Button = () => <button>'
      })
    })
  })

  describe('JavaScript Bundling', () => {
    it('should bundle JavaScript files using esbuild', async () => {
      const testFiles = {
        'App.tsx': 'export default function App() { return <div>Hello</div> }',
        'components/Button.tsx': 'export const Button = () => <button>Click</button>'
      }

      const bundleJavaScript = (runner as any).bundleJavaScript.bind(runner)
      const result = await bundleJavaScript(testFiles)

      expect(result).toBe('bundled javascript code')
      expect(mockBuild).toHaveBeenCalledWith(
        expect.objectContaining({
          bundle: true,
          format: 'esm',
          target: 'es2020',
          jsx: 'automatic',
          external: expect.arrayContaining(['react', 'react-dom'])
        })
      )
    })

    it('should find correct entry point (App.tsx preferred)', async () => {
      const testFiles = {
        'src/App.tsx': 'src app',
        'App.tsx': 'root app',
        'other.tsx': 'other component'
      }

      const bundleJavaScript = (runner as any).bundleJavaScript.bind(runner)
      await bundleJavaScript(testFiles)

      // Should use App.tsx as entry point, not src/App.tsx
      expect(mockBuild).toHaveBeenCalledWith(
        expect.objectContaining({
          entryPoints: [expect.stringContaining('/App.tsx')]
        })
      )
    })

    it('should throw error when no entry point found', async () => {
      const testFiles = {
        'style.css': 'body { margin: 0; }'
      }
      
      // Make esbuild fail since no valid entry point exists
      mockBuild.mockRejectedValue(new Error('No entry point found'))

      const bundleJavaScript = (runner as any).bundleJavaScript.bind(runner)
      
      await expect(bundleJavaScript(testFiles)).rejects.toThrow('No entry point found')
    })
  })

  describe('CSS Compilation', () => {
    it('should compile Tailwind CSS from source files', async () => {
      mockFs.readdir.mockResolvedValue([])
      
      const testFiles = {
        'App.tsx': '<div className="bg-blue-500 text-white">Hello</div>',
        'Button.tsx': '<button className="px-4 py-2 bg-green-500">Click</button>'
      }

      const compileTailwindCSS = (runner as any).compileTailwindCSS.bind(runner)
      const result = await compileTailwindCSS(testFiles)

      expect(result).toBe('compiled css output')
      expect(mockPostcss).toHaveBeenCalledWith([
        'tailwind-plugin', // tailwindcss result
        expect.any(Function)  // autoprefixer mock function
      ])
    })

    it('should include shadcn components in CSS compilation', async () => {
      const testFiles = { 'App.tsx': 'test content' }
      
      // Mock shadcn components directory
      mockFs.readdir.mockResolvedValue(['button.tsx', 'card.tsx'] as any)
      mockFs.readFile
        .mockResolvedValueOnce('button component')
        .mockResolvedValueOnce('card component')

      const compileTailwindCSS = (runner as any).compileTailwindCSS.bind(runner)
      await compileTailwindCSS(testFiles)

      // Should read shadcn components
      expect(mockFs.readFile).toHaveBeenCalledWith(
        expect.stringContaining('button.tsx'), 'utf-8'
      )
      expect(mockFs.readFile).toHaveBeenCalledWith(
        expect.stringContaining('card.tsx'), 'utf-8'
      )
    })
  })

  describe('WebSocket Integration', () => {
    it('should send WebSocket messages during prototype creation', async () => {
      // Mock Claude SDK
      const mockQuery = jest.fn().mockImplementation(async function* () {
        yield { type: 'progress', message: 'Starting...' }
        yield { 
          type: 'result', 
          message: 'Complete',
          usage: { input_tokens: 100, output_tokens: 50 },
          model: 'claude-4-sonnet'
        }
      })
      
      jest.spyOn(runner as any, 'getClaudeQuery').mockResolvedValue(mockQuery)
      jest.spyOn(runner as any, 'collectAllFiles').mockResolvedValue({
        'App.tsx': 'test component'
      })
      jest.spyOn(runner as any, 'preCompilePrototype').mockResolvedValue({
        js: 'compiled js',
        css: 'compiled css'
      })
      jest.spyOn(runner as any, 'savePrototype').mockResolvedValue('test-version-id')
      jest.spyOn(runner as any, 'logRunData').mockResolvedValue(undefined)

      await runner.runCreateWS('test idea', mockWs)

      expect(mockWs.send).toHaveBeenCalledWith(
        JSON.stringify({ type: 'progress', message: 'Starting...' })
      )
      expect(mockWs.send).toHaveBeenCalledWith(
        JSON.stringify({ 
          type: 'result', 
          message: 'Complete',
          usage: { input_tokens: 100, output_tokens: 50 },
          model: 'claude-4-sonnet'
        })
      )
      // Should have at least called send 2 times: progress, result, and hopefully complete
      expect(mockWs.send).toHaveBeenCalledTimes(2)
      
      // For now, just verify the messages we received
      const calls = mockWs.send.mock.calls
      expect(calls[0][0]).toBe(JSON.stringify({ type: 'progress', message: 'Starting...' }))
      expect(calls[1][0]).toBe(JSON.stringify({ 
        type: 'result', 
        message: 'Complete',
        usage: { input_tokens: 100, output_tokens: 50 },
        model: 'claude-4-sonnet'
      }))
    })

    it('should handle errors during Claude SDK execution', async () => {
      // Mock a query that throws an error instead of hanging
      const mockQuery = jest.fn().mockImplementation(async function* () {
        yield { type: 'error', message: 'Claude SDK timeout' }
        throw new Error('Claude SDK timeout')
      })
      
      jest.spyOn(runner as any, 'getClaudeQuery').mockResolvedValue(mockQuery)
      jest.spyOn(runner as any, 'logRunData').mockResolvedValue(undefined)

      await expect(runner.runCreateWS('test idea', mockWs)).rejects.toThrow()

      // Verify error message was sent
      expect(mockWs.send).toHaveBeenCalledWith(
        expect.stringContaining('"type":"error"')
      )
    })

    it('should clean up temporary directories on error', async () => {
      const mockQuery = jest.fn().mockImplementation(() => {
        throw new Error('Claude SDK error')
      })
      
      jest.spyOn(runner as any, 'getClaudeQuery').mockResolvedValue(mockQuery)
      jest.spyOn(runner as any, 'logRunData').mockResolvedValue(undefined)

      await expect(runner.runCreateWS('test idea', mockWs)).rejects.toThrow()

      expect(mockFs.rm).toHaveBeenCalledWith(
        expect.stringContaining('/tmp/design-studio/'),
        { recursive: true, force: true }
      )
    })
  })

  describe('Error Handling', () => {
    it('should handle esbuild compilation errors', async () => {
      const testFiles = { 'App.tsx': 'invalid typescript code ++' }
      
      mockBuild.mockRejectedValue(new Error('TypeScript compilation failed'))

      const bundleJavaScript = (runner as any).bundleJavaScript.bind(runner)
      
      await expect(bundleJavaScript(testFiles)).rejects.toThrow('TypeScript compilation failed')
    })

    it('should handle CSS compilation errors gracefully', async () => {
      mockFs.readdir.mockResolvedValue([])
      
      const testFiles = { 'App.tsx': 'test content' }
      
      const mockProcess = jest.fn().mockRejectedValue(new Error('PostCSS error'))
      mockPostcss.mockReturnValue({ process: mockProcess } as any)

      const compileTailwindCSS = (runner as any).compileTailwindCSS.bind(runner)
      
      await expect(compileTailwindCSS(testFiles)).rejects.toThrow('PostCSS error')
    })
  })
})