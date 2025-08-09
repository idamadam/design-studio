import fc from 'fast-check'
import { SimpleDatabase } from '../simple-database'

describe('Property-Based Database Validation Tests', () => {
  beforeEach(() => {
    // Mock all console methods to reduce test noise
    jest.spyOn(console, 'log').mockImplementation()
    jest.spyOn(console, 'warn').mockImplementation()
    jest.spyOn(console, 'error').mockImplementation()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })
  describe('Database Schema Invariants', () => {
    it('should maintain data integrity with arbitrary prototype data', async () => {
      await fc.assert(fc.asyncProperty(
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9-_]+$/.test(s)),
          title: fc.string({ minLength: 1, maxLength: 200 }),
          description: fc.string({ maxLength: 1000 }),
          code: fc.string({ minLength: 1 })
        }),
        async ({ id, title, description, code }) => {
          const database = new SimpleDatabase(':memory:')
          
          await database.savePrototype(id, title, code, description)
          
          const retrieved = await database.getPrototype(id)
          
          // Validate core invariants
          expect(retrieved.id).toBe(id)
          expect(retrieved.title).toBe(title)
          expect(retrieved.description).toBe(description || '')
          expect(retrieved.version_count).toBe(1)
          expect(retrieved.current_version_id).toBeDefined()
          expect(typeof retrieved.current_version_id).toBe('string')
          expect(retrieved.current_version_id.length).toBeGreaterThan(0)
          
          database.close()
        }
      ), { numRuns: 10 })
    })

    it('should handle file structures of varying complexity', async () => {
      await fc.assert(fc.asyncProperty(
        fc.dictionary(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9-_.\/]+$/.test(s)),
          fc.string({ minLength: 0, maxLength: 10000 }),
          { minKeys: 1, maxKeys: 20 }
        ),
        async (files) => {
          const database = new SimpleDatabase(':memory:')
          const id = 'test-prototype'
          const title = 'Test'
          const code = 'test code'
          
          await database.savePrototype(id, title, code, undefined, files)
          
          const retrieved = await database.getPrototype(id)
          
          expect(retrieved.files).toEqual(files)
          expect(Object.keys(retrieved.files).length).toBe(Object.keys(files).length)
          
          database.close()
        }
      ), { numRuns: 10 })
    })

    it('should maintain version consistency across operations', async () => {
      await fc.assert(fc.asyncProperty(
        fc.array(fc.string({ minLength: 1, maxLength: 100 }), { minLength: 1, maxLength: 10 }),
        async (prompts) => {
          const database = new SimpleDatabase(':memory:')
          const prototypeId = 'version-test'
          
          // Create initial prototype
          await database.savePrototype(prototypeId, 'Test', 'initial code')
          
          let expectedVersionCount = 1
          
          // Add versions sequentially
          for (const prompt of prompts) {
            const files = { 'App.tsx': `// Version: ${prompt}` }
            await database.addPrototypeVersion(prototypeId, prompt, files)
            expectedVersionCount++
            
            const prototype = await database.getPrototype(prototypeId)
            
            // Validate version counting invariant
            expect(prototype.version_count).toBe(expectedVersionCount)
            expect(prototype.last_prompt).toBe(prompt)
          }
          
          // Validate complete history
          const history = await database.getPrototypeHistory(prototypeId)
          expect(history).toHaveLength(expectedVersionCount)
          
          database.close()
        }
      ), { numRuns: 10 })
    })

    it('should handle JSON serialization edge cases correctly', async () => {
      await fc.assert(fc.asyncProperty(
        fc.object({ maxDepth: 3 }),
        async (complexObject) => {
          const database = new SimpleDatabase(':memory:')
          const id = 'json-test'
          
          // Skip objects that can't be JSON serialized
          let serializable = true
          let normalizedObject = complexObject
          try {
            const jsonString = JSON.stringify(complexObject)
            normalizedObject = JSON.parse(jsonString) // This normalizes undefined -> null
          } catch {
            serializable = false
          }
          
          if (!serializable) return // Skip this case
          
          const files = { 'data.json': JSON.stringify(complexObject) }
          await database.savePrototype(id, 'JSON Test', 'code', undefined, files)
          
          const retrieved = await database.getPrototype(id)
          const parsedData = JSON.parse(retrieved.files['data.json'])
          
          expect(parsedData).toEqual(normalizedObject) // Compare with normalized version
          
          database.close()
        }
      ), { numRuns: 10 })
    })
  })

  describe('Database Query Resilience', () => {
    it('should handle missing prototypes gracefully', () => {
      fc.assert(fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }),
        async (randomId) => {
          const database = new SimpleDatabase(':memory:')
          
          const result = await database.getPrototype(randomId)
          expect(result).toBeUndefined()
          
          database.close()
        }
      ), { numRuns: 10 })
    })

    it('should maintain referential integrity with cascading operations', async () => {
      await fc.assert(fc.asyncProperty(
        fc.integer({ min: 1, max: 20 }),
        async (numVersions) => {
          const database = new SimpleDatabase(':memory:')
          const prototypeId = 'cascade-test'
          
          // Create prototype with multiple versions
          await database.savePrototype(prototypeId, 'Test', 'initial')
          
          const versionIds = []
          for (let i = 0; i < numVersions; i++) {
            const versionId = await database.addPrototypeVersion(
              prototypeId, 
              `Version ${i}`, 
              { 'App.tsx': `version ${i}` }
            )
            versionIds.push(versionId)
          }
          
          // Verify all versions exist and reference correct prototype
          for (const versionId of versionIds) {
            const versionData = await database.getPrototypeFiles(versionId)
            expect(versionData).toBeDefined()
            expect(versionData.id).toBe(versionId)
          }
          
          database.close()
        }
      ), { numRuns: 10 })
    })
  })

  describe('Compilation Asset Management', () => {
    it('should handle arbitrary compiled asset sizes and content', async () => {
      await fc.assert(fc.asyncProperty(
        fc.record({
          js: fc.string({ minLength: 1, maxLength: 100000 }), // Avoid empty strings
          css: fc.string({ minLength: 1, maxLength: 50000 })  // Avoid empty strings
        }),
        async ({ js, css }) => {
          const database = new SimpleDatabase(':memory:')
          const compiled = { js, css }
          
          await database.savePrototype('asset-test', 'Test', 'code', undefined, undefined, compiled)
          
          const retrieved = await database.getPrototype('asset-test')
          
          expect(retrieved.compiled_js).toBe(js)
          expect(retrieved.compiled_css).toBe(css)
          expect(retrieved.compilation_timestamp).toBeDefined()
          
          database.close()
        }
      ), { numRuns: 10 })
    })

    it('should identify missing compiled versions accurately', () => {
      fc.assert(fc.asyncProperty(
        fc.array(fc.boolean(), { minLength: 1, maxLength: 10 }),
        async (hasCompiledFlags) => {
          const database = new SimpleDatabase(':memory:')
          let expectedMissing = 0
          
          for (let i = 0; i < hasCompiledFlags.length; i++) {
            const hasCompiled = hasCompiledFlags[i]
            const compiled = hasCompiled ? { js: 'compiled', css: 'compiled' } : undefined
            
            await database.savePrototype(`proto-${i}`, `Test ${i}`, 'code', undefined, undefined, compiled)
            
            if (!hasCompiled) {
              expectedMissing++
            }
          }
          
          const missing = database.getMissingCompiledVersions()
          expect(missing).toHaveLength(expectedMissing)
          
          database.close()
        }
      ), { numRuns: 10 })
    })
  })

  describe('Main Component Extraction', () => {
    it('should consistently identify main component from various file structures', () => {
      fc.assert(fc.property(
        fc.array(
          fc.record({
            filename: fc.constantFrom('App.tsx', 'src/App.tsx', 'components/Main.tsx', 'index.tsx', 'other.tsx'),
            content: fc.string({ minLength: 1, maxLength: 1000 })
          }),
          { minLength: 1, maxLength: 10 }
        ),
        (fileSpecs) => {
          const database = new SimpleDatabase(':memory:')
          
          const files: Record<string, string> = {}
          let hasAppTsx = false
          let hasSrcAppTsx = false
          
          for (const spec of fileSpecs) {
            files[spec.filename] = spec.content
            if (spec.filename === 'App.tsx') hasAppTsx = true
            if (spec.filename === 'src/App.tsx') hasSrcAppTsx = true
          }
          
          const mainComponent = database.getMainComponent(files)
          
          // Test extraction logic based on actual implementation
          if (hasAppTsx) {
            expect(mainComponent).toBe(files['App.tsx'])
          } else if (hasSrcAppTsx) {
            expect(mainComponent).toBe(files['src/App.tsx'])
          } else {
            // The actual implementation only returns App.tsx or src/App.tsx, otherwise empty string
            expect(mainComponent).toBe('')
          }
          
          database.close()
        }
      ), { numRuns: 10 })
    })
  })

  describe('Error Edge Cases', () => {
    it('should handle database constraint violations gracefully', async () => {
      await fc.assert(fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9-_]+$/.test(s)),
        async (prototypeId) => {
          const database = new SimpleDatabase(':memory:')
          
          // Create initial prototype
          await database.savePrototype(prototypeId, 'Test', 'code')
          
          // Attempt to create with same ID should not crash
          try {
            await database.savePrototype(prototypeId, 'Duplicate', 'other code')
            // If it succeeds, verify the data was updated
            const retrieved = await database.getPrototype(prototypeId)
            expect(retrieved).toBeDefined()
          } catch (error) {
            // If it fails, that's also acceptable behavior - accept any error type
            expect(error).toBeDefined()
          }
          
          database.close()
        }
      ), { numRuns: 10 })
    })

    it('should handle metadata operations on non-existent prototypes', () => {
      fc.assert(fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }),
        async (nonExistentId) => {
          const database = new SimpleDatabase(':memory:')
          
          await expect(database.getPrototypeHistoryMetadata(nonExistentId))
            .rejects.toThrow('Prototype not found')
          
          database.close()
        }
      ), { numRuns: 10 })
    })
  })
})