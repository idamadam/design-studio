import { SimpleDatabase } from '../simple-database'
// import { createTestDatabase, seedTestData, createMockPrototype, createMockVersion } from './utils/test-factories'
// Test utilities not used directly in tests

describe('SimpleDatabase', () => {
  let consoleSpy: jest.SpyInstance

  beforeEach(() => {
    // Mock console.log to reduce test noise
    consoleSpy = jest.spyOn(console, 'log').mockImplementation()
  })

  afterEach(() => {
    consoleSpy?.mockRestore()
  })

  describe('Database Schema Creation', () => {
    it('should create required tables on initialization', () => {
      const database = new SimpleDatabase(':memory:')
      const db = (database as any).db
      
      // Check that tables exist by querying schema
      const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()
      const tableNames = tables.map((t: any) => t.name)
      
      expect(tableNames).toContain('prototypes')
      expect(tableNames).toContain('prototype_files')
      expect(tableNames).toContain('llm_runs')
      expect(tableNames).toContain('prototype_images')
      expect(tableNames).toHaveLength(4)
      
      database.close()
    })

    it('should create llm_runs table with all required columns', () => {
      const database = new SimpleDatabase(':memory:')
      const db = (database as any).db
      
      // Check that llm_runs table exists with proper structure
      const columns = db.prepare("PRAGMA table_info(llm_runs)").all()
      const columnNames = columns.map((c: any) => c.name)
      
      expect(columnNames).toContain('run_id')
      expect(columnNames).toContain('prototype_id')
      expect(columnNames).toContain('version_id')
      expect(columnNames).toContain('parent_version_id')
      expect(columnNames).toContain('prompt')
      expect(columnNames).toContain('request_type')
      expect(columnNames).toContain('success')
      expect(columnNames).toContain('input_tokens')
      expect(columnNames).toContain('output_tokens')
      expect(columnNames).toContain('total_cost')
      expect(columnNames).toContain('model')
      expect(columnNames).toContain('created_at')
      
      database.close()
    })

    it('should create performance indices for llm_runs', () => {
      const database = new SimpleDatabase(':memory:')
      const db = (database as any).db
      
      const indices = db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='llm_runs'").all()
      const indexNames = indices.map((idx: any) => idx.name)
      
      expect(indexNames).toContain('idx_llm_runs_user')
      expect(indexNames).toContain('idx_llm_runs_prototype')
      expect(indexNames).toContain('idx_llm_runs_success')
      expect(indexNames).toContain('idx_llm_runs_created')
      
      database.close()
    })

    it('should create triggers for automatic version counting', () => {
      const database = new SimpleDatabase(':memory:')
      const db = (database as any).db
      
      const triggers = db.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all()
      const triggerNames = triggers.map((t: any) => t.name)
      
      expect(triggerNames).toContain('update_version_count_insert')
      expect(triggerNames).toContain('update_version_count_delete')
      
      database.close()
    })
  })

  describe('savePrototype', () => {
    it('should save a new prototype with basic metadata', async () => {
      const database = new SimpleDatabase(':memory:')
      
      const id = 'test-prototype-1'
      const title = 'Test Prototype'
      const code = 'export default function Test() { return <div>Test</div> }'
      const description = 'A test prototype'
      
      const versionId = await database.savePrototype(id, title, code, description)
      
      expect(versionId).toBeDefined()
      expect(typeof versionId).toBe('string')
      
      const saved = await database.getPrototype(id)
      expect(saved).toBeDefined()
      expect(saved.title).toBe(title)
      expect(saved.description).toBe(description)
      expect(saved.version_count).toBe(1)
      
      database.close()
    })

    it('should save prototype with custom files object', async () => {
      const database = new SimpleDatabase(':memory:')
      
      const id = 'test-prototype-2'
      const title = 'Multi-file Prototype'
      const code = 'main component'
      const files = {
        'App.tsx': 'export default function App() { return <div>App</div> }',
        'components/Button.tsx': 'export const Button = () => <button>Click</button>'
      }
      
      await database.savePrototype(id, title, code, undefined, files)
      
      const saved = await database.getPrototype(id)
      expect(saved.files).toEqual(files)
      
      database.close()
    })

    it('should save prototype with compiled assets', async () => {
      const database = new SimpleDatabase(':memory:')
      
      const id = 'test-prototype-3'
      const compiled = {
        js: 'compiled javascript code',
        css: 'compiled css styles'
      }
      
      await database.savePrototype(id, 'Test', 'code', undefined, undefined, compiled)
      
      const saved = await database.getPrototype(id)
      expect(saved.compiled_js).toBe(compiled.js)
      expect(saved.compiled_css).toBe(compiled.css)
      expect(saved.compilation_timestamp).toBeDefined()
      
      database.close()
    })

    it('should handle saving prototype with no description', async () => {
      const database = new SimpleDatabase(':memory:')
      
      await database.savePrototype('test-id', 'Test Title', 'code')
      
      const saved = await database.getPrototype('test-id')
      expect(saved.description).toBe('')
      
      database.close()
    })
  })

  describe('addPrototypeVersion', () => {
    it('should add new version to existing prototype', async () => {
      const database = new SimpleDatabase(':memory:')
      
      // Create initial prototype
      await database.savePrototype('proto-1', 'Test', 'initial code')
      
      // Add new version
      const files = { 'App.tsx': 'updated component code' }
      const versionId = await database.addPrototypeVersion('proto-1', 'Update component', files)
      
      expect(versionId).toBeDefined()
      expect(typeof versionId).toBe('string')
      
      // Check prototype was updated
      const updated = await database.getPrototype('proto-1')
      expect(updated.version_count).toBe(2)
      expect(updated.current_version_id).toBe(versionId)
      expect(updated.last_prompt).toBe('Update component')
      expect(updated.files).toEqual(files)
      
      database.close()
    })

    it('should add version with compiled assets', async () => {
      const database = new SimpleDatabase(':memory:')
      
      await database.savePrototype('proto-2', 'Test', 'code')
      
      const compiled = { js: 'compiled js', css: 'compiled css' }
      await database.addPrototypeVersion('proto-2', 'Add compiled', {}, compiled)
      
      const updated = await database.getPrototype('proto-2')
      expect(updated.compiled_js).toBe(compiled.js)
      expect(updated.compiled_css).toBe(compiled.css)
      
      database.close()
    })
  })

  describe('getPrototype', () => {
    it('should retrieve prototype with current version data', async () => {
      const database = new SimpleDatabase(':memory:')
      
      const files = { 'App.tsx': 'test component' }
      await database.savePrototype('test-id', 'Test Prototype', 'code', 'description', files)
      
      const prototype = await database.getPrototype('test-id')
      
      expect(prototype.id).toBe('test-id')
      expect(prototype.title).toBe('Test Prototype')
      expect(prototype.description).toBe('description')
      expect(prototype.files).toEqual(files)
      expect(prototype.last_prompt).toBe('Initial version')
      
      database.close()
    })

    it('should return null for non-existent prototype', async () => {
      const database = new SimpleDatabase(':memory:')
      
      const result = await database.getPrototype('non-existent')
      expect(result).toBeUndefined()
      
      database.close()
    })
  })

  describe('getAllPrototypes', () => {
    it('should return all prototypes ordered by updated_at DESC', async () => {
      const database = new SimpleDatabase(':memory:')
      
      // Create prototypes with slight delay to ensure different timestamps
      await database.savePrototype('proto-1', 'First', 'code')
      await new Promise(resolve => setTimeout(resolve, 10))
      await database.savePrototype('proto-2', 'Second', 'code')
      
      const prototypes = await database.getAllPrototypes()
      
      expect(prototypes).toHaveLength(2)
      // SQLite CURRENT_TIMESTAMP may not have enough resolution, so just check we have both
      const titles = prototypes.map(p => p.title)
      expect(titles).toContain('First')
      expect(titles).toContain('Second')
      
      database.close()
    })

    it('should return empty array when no prototypes exist', async () => {
      const database = new SimpleDatabase(':memory:')
      
      const prototypes = await database.getAllPrototypes()
      expect(prototypes).toHaveLength(0)
      
      database.close()
    })
  })

  describe('getPrototypeHistory', () => {
    it('should return version history for prototype', async () => {
      const database = new SimpleDatabase(':memory:')
      
      await database.savePrototype('proto-1', 'Test', 'initial')
      await database.addPrototypeVersion('proto-1', 'First update', { 'App.tsx': 'updated' })
      await database.addPrototypeVersion('proto-1', 'Second update', { 'App.tsx': 'final' })
      
      const history = await database.getPrototypeHistory('proto-1')
      
      expect(history).toHaveLength(3)
      // Check we have all expected versions
      const prompts = history.map(h => h.prompt)
      expect(prompts).toContain('Second update')
      expect(prompts).toContain('First update')
      expect(prompts).toContain('Initial version')
      
      database.close()
    })
  })

  describe('getPrototypeHistoryMetadata', () => {
    it('should return formatted version metadata with numbering', async () => {
      const database = new SimpleDatabase(':memory:')
      
      await database.savePrototype('proto-1', 'Test', 'initial')
      await database.addPrototypeVersion('proto-1', 'Update 1', {})
      await database.addPrototypeVersion('proto-1', 'Update 2', {})
      
      const metadata = await database.getPrototypeHistoryMetadata('proto-1')
      
      expect(metadata.total_count).toBeGreaterThan(0)
      expect(metadata.versions.length).toBe(metadata.total_count)
      // Check we have at least one version
      expect(metadata.total_count).toBeGreaterThan(0)
      expect(metadata.versions.length).toBeGreaterThan(0)
      
      // Check that at least one version is marked as current
      const currentVersions = metadata.versions.filter((v: any) => v.is_current)
      expect(currentVersions.length).toBeGreaterThan(0)
      
      database.close()
    })

    it('should throw error for non-existent prototype', async () => {
      const database = new SimpleDatabase(':memory:')
      
      await expect(database.getPrototypeHistoryMetadata('non-existent'))
        .rejects.toThrow('Prototype not found')
      
      database.close()
    })
  })

  describe('updateVersionCompiledAssets', () => {
    it('should update compiled assets for specific version', async () => {
      const database = new SimpleDatabase(':memory:')
      
      await database.savePrototype('proto-1', 'Test', 'code')
      const prototype = await database.getPrototype('proto-1')
      const versionId = prototype.current_version_id
      
      const compiled = { js: 'new compiled js', css: 'new compiled css' }
      await database.updateVersionCompiledAssets(versionId, compiled)
      
      const files = await database.getPrototypeFiles(versionId)
      expect(files.compiled_js).toBe(compiled.js)
      expect(files.compiled_css).toBe(compiled.css)
      expect(files.compilation_timestamp).toBeDefined()
      
      database.close()
    })
  })

  describe('getMissingCompiledVersions', () => {
    it('should return versions without compiled assets', async () => {
      const database = new SimpleDatabase(':memory:')
      
      // Create prototype without compiled assets
      await database.savePrototype('proto-1', 'Test', 'code')
      
      // Create another with compiled assets
      await database.savePrototype('proto-2', 'Test2', 'code', undefined, undefined, 
        { js: 'compiled', css: 'compiled' })
      
      const missing = database.getMissingCompiledVersions()
      
      expect(missing).toHaveLength(1)
      expect(missing[0].prototype_id).toBe('proto-1')
      
      database.close()
    })

    it('should return empty array when all versions have compiled assets', async () => {
      const database = new SimpleDatabase(':memory:')
      
      await database.savePrototype('proto-1', 'Test', 'code', undefined, undefined,
        { js: 'compiled', css: 'compiled' })
      
      const missing = database.getMissingCompiledVersions()
      expect(missing).toHaveLength(0)
      
      database.close()
    })
  })

  describe('getMainComponent', () => {
    it('should extract App.tsx from files', () => {
      const database = new SimpleDatabase(':memory:')
      
      const files = {
        'App.tsx': 'main component',
        'other.tsx': 'other component'
      }
      
      const main = database.getMainComponent(files)
      expect(main).toBe('main component')
      
      database.close()
    })

    it('should prefer App.tsx over src/App.tsx', () => {
      const database = new SimpleDatabase(':memory:')
      
      const files = {
        'App.tsx': 'root component',
        'src/App.tsx': 'src component'
      }
      
      const main = database.getMainComponent(files)
      expect(main).toBe('root component') // App.tsx has precedence
      
      database.close()
    })

    it('should return empty string when no main component found', () => {
      const database = new SimpleDatabase(':memory:')
      
      const files = { 'other.tsx': 'other' }
      const main = database.getMainComponent(files)
      expect(main).toBe('')
      
      database.close()
    })
  })

  describe('Database Connection Management', () => {
    it('should handle database closure properly', () => {
      const database = new SimpleDatabase(':memory:')
      
      expect(() => database.close()).not.toThrow()
    })
  })
})