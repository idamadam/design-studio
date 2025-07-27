import Database from 'better-sqlite3';
import { z } from 'zod';
import { 
  JobStatus, DatabaseStatements, CreatePrototypeInput, PrototypeViewport,
  DatabaseJob, DatabasePrototype, DatabaseIteration, DatabaseState, DatabaseCheckpoint,
  DatabaseJobSchema, DatabasePrototypeSchema, DatabaseIterationSchema, DatabaseStateSchema, DatabaseCheckpointSchema, DatabasePrototypeViewportSchema,
  RawPrototypeRow, RawStateRow,
  safeParseJson, safeStringifyJson
} from './types';

export default class JobDatabase {
  private db: Database.Database;
  private statements!: DatabaseStatements; // Definite assignment assertion

  constructor(dbPath: string = 'jobs.db') {
    this.db = new Database(dbPath);
    this.createTables();
    this.prepareStatements();
  }

  private createTables(): void {
    // Create tables if they don't exist (migration-friendly)
    // Drop legacy snake_case tables if they exist
    this.db.exec(`DROP TABLE IF EXISTS prototype_states`);

    // Jobs table with camelCase column names
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
        request TEXT NOT NULL,
        jobType TEXT NOT NULL DEFAULT 'general',
        prototypeId TEXT,
        parameters TEXT, -- JSON string
        output TEXT,
        error TEXT,
        processPid INTEGER,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      )
    `);

    // Prototypes table with camelCase column names and JSON fields
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS prototypes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        thumbnail TEXT,
        tags TEXT NOT NULL, -- JSON array
        viewport TEXT NOT NULL, -- JSON object
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      )
    `);

    // Iterations table with camelCase column names
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS iterations (
        id TEXT PRIMARY KEY,
        prototypeId TEXT NOT NULL,
        version TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        notes TEXT,
        createdAt INTEGER NOT NULL,
        FOREIGN KEY(prototypeId) REFERENCES prototypes(id) ON DELETE CASCADE,
        UNIQUE(prototypeId, version)
      )
    `);

    // States table with camelCase column names
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS prototypeStates (
        id TEXT PRIMARY KEY,
        iterationId TEXT NOT NULL,
        stateId TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        props TEXT NOT NULL, -- JSON object
        FOREIGN KEY(iterationId) REFERENCES iterations(id) ON DELETE CASCADE,
        UNIQUE(iterationId, stateId)
      )
    `);

    // Checkpoints table for automatic checkpoint metadata
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS checkpoints (
        id TEXT PRIMARY KEY,
        prototypeId TEXT NOT NULL,
        filename TEXT NOT NULL,
        createdAt INTEGER NOT NULL,
        jobId TEXT,
        size INTEGER,
        FOREIGN KEY(prototypeId) REFERENCES prototypes(id) ON DELETE CASCADE,
        UNIQUE(prototypeId, filename)
      )
    `);
  }

  private prepareStatements(): void {
    this.statements = {
      // Job statements
      insertJob: this.db.prepare('INSERT INTO jobs (id, status, request, jobType, prototypeId, parameters, output, error, processPid, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
      getJobById: this.db.prepare('SELECT * FROM jobs WHERE id = ?'),
      getAllJobs: this.db.prepare('SELECT * FROM jobs ORDER BY createdAt DESC LIMIT ? OFFSET ?'),
      updateJobStatus: this.db.prepare('UPDATE jobs SET status = ?, updatedAt = ? WHERE id = ?'),
      updateJobPid: this.db.prepare('UPDATE jobs SET processPid = ?, updatedAt = ? WHERE id = ?'),
      updateJobOutput: this.db.prepare('UPDATE jobs SET output = ?, updatedAt = ? WHERE id = ?'),
      updateJobError: this.db.prepare('UPDATE jobs SET error = ?, status = ?, updatedAt = ? WHERE id = ?'),
      getInterruptedJobs: this.db.prepare('SELECT * FROM jobs WHERE status = ? AND processPid IS NOT NULL'),
      getJobsByType: this.db.prepare('SELECT * FROM jobs WHERE jobType = ? ORDER BY createdAt DESC'),
      getJobsByPrototype: this.db.prepare('SELECT * FROM jobs WHERE prototypeId = ? ORDER BY createdAt DESC'),
      
      // Prototype statements
      insertPrototype: this.db.prepare('INSERT INTO prototypes (id, title, description, thumbnail, tags, viewport, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
      getPrototypeById: this.db.prepare('SELECT * FROM prototypes WHERE id = ?'),
      getAllPrototypes: this.db.prepare('SELECT * FROM prototypes ORDER BY updatedAt DESC'),
      updatePrototype: this.db.prepare('UPDATE prototypes SET title = ?, description = ?, thumbnail = ?, tags = ?, viewport = ?, updatedAt = ? WHERE id = ?'),
      deletePrototype: this.db.prepare('DELETE FROM prototypes WHERE id = ?'),
      
      // Iteration statements
      insertIteration: this.db.prepare('INSERT INTO iterations (id, prototypeId, version, title, description, notes, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'),
      getIterationById: this.db.prepare('SELECT * FROM iterations WHERE id = ?'),
      getIterationsByPrototype: this.db.prepare('SELECT * FROM iterations WHERE prototypeId = ? ORDER BY createdAt DESC'),
      getIterationByVersion: this.db.prepare('SELECT * FROM iterations WHERE prototypeId = ? AND version = ?'),
      updateIteration: this.db.prepare('UPDATE iterations SET title = ?, description = ?, notes = ? WHERE id = ?'),
      deleteIteration: this.db.prepare('DELETE FROM iterations WHERE id = ?'),
      
      // State statements
      insertState: this.db.prepare('INSERT INTO prototypeStates (id, iterationId, stateId, name, description, props) VALUES (?, ?, ?, ?, ?, ?)'),
      getStatesByIteration: this.db.prepare('SELECT * FROM prototypeStates WHERE iterationId = ?'),
      deleteStatesByIteration: this.db.prepare('DELETE FROM prototypeStates WHERE iterationId = ?'),
      
      // Checkpoint statements
      insertCheckpoint: this.db.prepare('INSERT INTO checkpoints (id, prototypeId, filename, createdAt, jobId, size) VALUES (?, ?, ?, ?, ?, ?)'),
      getCheckpointsByPrototype: this.db.prepare('SELECT * FROM checkpoints WHERE prototypeId = ? ORDER BY createdAt DESC'),
      deleteCheckpoint: this.db.prepare('DELETE FROM checkpoints WHERE id = ?')
    };
  }

  createJob(id: string, request: string, jobType: string = 'general', prototypeId?: string, parameters?: any): DatabaseJob {
    const now = Date.now();
    const parametersJson = parameters ? safeStringifyJson(parameters) : null;
    
    this.statements.insertJob.run(
      id, 'pending', request, jobType, 
      prototypeId || null, parametersJson, 
      null, null, null, now, now
    );
    
    const rawJob = this.statements.getJobById.get(id);
    const parsed = DatabaseJobSchema.safeParse(rawJob);
    if (!parsed.success) {
      throw new Error(`Failed to create job: ${parsed.error.message}`);
    }
    return parsed.data;
  }

  getJob(id: string): DatabaseJob | undefined {
    const rawJob = this.statements.getJobById.get(id);
    if (!rawJob) return undefined;
    
    const parsed = DatabaseJobSchema.safeParse(rawJob);
    return parsed.success ? parsed.data : undefined;
  }

  getJobs(limit: number = 50, offset: number = 0): DatabaseJob[] {
    const rawJobs = this.statements.getAllJobs.all(limit, offset);
    return rawJobs
      .map(job => DatabaseJobSchema.safeParse(job))
      .filter(result => result.success)
      .map(result => result.data);
  }

  updateJobStatus(id: string, status: JobStatus): void {
    this.statements.updateJobStatus.run(status, Date.now(), id);
  }

  updateJobPid(id: string, pid: number | null): void {
    this.statements.updateJobPid.run(pid, Date.now(), id);
  }

  updateJobOutput(id: string, output: string): void {
    this.statements.updateJobOutput.run(output, Date.now(), id);
  }

  updateJobError(id: string, error: string): void {
    this.statements.updateJobError.run(error, 'failed', Date.now(), id);
  }

  getInterruptedJobs(): DatabaseJob[] {
    const rawJobs = this.statements.getInterruptedJobs.all('running');
    return rawJobs
      .map(job => DatabaseJobSchema.safeParse(job))
      .filter(result => result.success)
      .map(result => result.data);
  }


  isOpen(): boolean {
    return this.db.open;
  }

  close(): void {
    this.db.close();
  }

  // Prototype management methods
  createPrototype(input: CreatePrototypeInput): DatabasePrototype {
    const now = Date.now();
    
    // Create default viewport if not provided
    const viewport: PrototypeViewport = {
      responsive: input.viewport?.responsive ?? true,
      targetPlatform: (input.viewport?.targetPlatform as 'web' | 'mobile' | 'desktop' | 'tablet') ?? 'web',
      defaultSize: input.viewport?.defaultSize
    };
    
    this.statements.insertPrototype.run(
      input.id,
      input.title,
      input.description,
      input.thumbnail || null,
      safeStringifyJson(input.tags || [], `prototype[${input.id}].tags`),
      safeStringifyJson(viewport, `prototype[${input.id}].viewport`),
      now,
      now
    );
    
    const created = this.getPrototype(input.id);
    if (!created) throw new Error("Failed to create prototype");
    return created;
  }

  getPrototype(id: string): DatabasePrototype | undefined {
    const rawPrototype = this.statements.getPrototypeById.get(id) as RawPrototypeRow | undefined;
    if (!rawPrototype) return undefined;
    
    // Parse and validate the prototype data
    const prototypeData = {
      ...rawPrototype,
      tags: safeParseJson(rawPrototype.tags, z.array(z.string()), [], `prototype[${id}].tags`),
      viewport: safeParseJson(rawPrototype.viewport, DatabasePrototypeViewportSchema, {
        responsive: true,
        targetPlatform: 'web' as const
      }, `prototype[${id}].viewport`)
    };
    
    const parsed = DatabasePrototypeSchema.safeParse(prototypeData);
    return parsed.success ? parsed.data : undefined;
  }

  getAllPrototypes(): DatabasePrototype[] {
    const rawPrototypes = this.statements.getAllPrototypes.all() as RawPrototypeRow[];
    return rawPrototypes
      .map(p => {
        const prototypeData = {
          ...p,
          tags: safeParseJson(p.tags, z.array(z.string()), [], `prototype[${p.id}].tags`),
          viewport: safeParseJson(p.viewport, DatabasePrototypeViewportSchema, {
            responsive: true,
            targetPlatform: 'web' as const
          }, `prototype[${p.id}].viewport`)
        };
        return DatabasePrototypeSchema.safeParse(prototypeData);
      })
      .filter(result => result.success)
      .map(result => result.data);
  }

  updatePrototype(id: string, updates: Partial<DatabasePrototype>): void {
    const now = Date.now();
    this.statements.updatePrototype.run(
      updates.title || '',
      updates.description || '',
      updates.thumbnail || null,
      updates.tags ? safeStringifyJson(updates.tags) : '[]',
      updates.viewport ? safeStringifyJson(updates.viewport) : '{}',
      now,
      id
    );
  }

  deletePrototype(id: string): void {
    this.statements.deletePrototype.run(id);
  }

  // Iteration management methods
  createIteration(iteration: Omit<DatabaseIteration, 'id' | 'createdAt'> & { states?: any[] }): DatabaseIteration {
    const now = Date.now();
    const iterationId = `${iteration.prototypeId}_${iteration.version}`;
    
    this.statements.insertIteration.run(
      iterationId,
      iteration.prototypeId,
      iteration.version,
      iteration.title,
      iteration.description,
      iteration.notes || null,
      now
    );

    // Create states if provided
    if (iteration.states && Array.isArray(iteration.states)) {
      iteration.states.forEach((state: any) => {
        this.createState(iterationId, state);
      });
    }

    const created = this.getIteration(iterationId);
    if (!created) throw new Error("Failed to create iteration");
    return created;
  }

  getIteration(id: string): DatabaseIteration | undefined {
    const rawIteration = this.statements.getIterationById.get(id);
    if (!rawIteration) return undefined;
    
    const parsed = DatabaseIterationSchema.safeParse(rawIteration);
    return parsed.success ? parsed.data : undefined;
  }

  getIterationsByPrototype(prototypeId: string): DatabaseIteration[] {
    const rawIterations = this.statements.getIterationsByPrototype.all(prototypeId);
    return rawIterations
      .map(iteration => DatabaseIterationSchema.safeParse(iteration))
      .filter(result => result.success)
      .map(result => result.data);
  }

  getIterationByVersion(prototypeId: string, version: string): DatabaseIteration | undefined {
    const rawIteration = this.statements.getIterationByVersion.get(prototypeId, version);
    if (!rawIteration) return undefined;
    
    const parsed = DatabaseIterationSchema.safeParse(rawIteration);
    return parsed.success ? parsed.data : undefined;
  }

  updateIteration(id: string, updates: Partial<Omit<DatabaseIteration, 'id' | 'prototypeId' | 'version' | 'createdAt'>>): void {
    this.statements.updateIteration.run(
      updates.title || '',
      updates.description || '',
      updates.notes || null,
      id
    );
  }

  deleteIteration(id: string): void {
    this.statements.deleteIteration.run(id);
  }

  // State management methods
  createState(iterationId: string, state: Omit<DatabaseState, 'id' | 'iterationId'>): DatabaseState {
    const stateId = `${iterationId}_${state.stateId}`;
    this.statements.insertState.run(
      stateId,
      iterationId,
      state.stateId,
      state.name,
      state.description,
      safeStringifyJson(state.props || {}, `state[${state.stateId}].props`)
    );
    
    const created = this.getStateById(stateId);
    if (!created) throw new Error("Failed to create state");
    return created;
  }

  getStateById(id: string): DatabaseState | undefined {
    // For now, we'll get all states and find the one we need
    // In production, you'd want a dedicated getStateById query
    const iterationId = id.substring(0, id.lastIndexOf('_'));
    const states = this.getStatesByIteration(iterationId);
    return states.find(state => state.id === id);
  }

  getStatesByIteration(iterationId: string): DatabaseState[] {
    const rawStates = this.statements.getStatesByIteration.all(iterationId) as RawStateRow[];
    return rawStates
      .map(state => {
        const stateData = {
          ...state,
          props: safeParseJson(state.props, z.record(z.string(), z.unknown()), {}, `state[${state.id}].props`)
        };
        return DatabaseStateSchema.safeParse(stateData);
      })
      .filter(result => result.success)
      .map(result => result.data);
  }

  deleteStatesByIteration(iterationId: string): void {
    this.statements.deleteStatesByIteration.run(iterationId);
  }

  // Additional job query methods
  getJobsByType(jobType: string): DatabaseJob[] {
    const rawJobs = this.statements.getJobsByType.all(jobType);
    return rawJobs
      .map(job => DatabaseJobSchema.safeParse(job))
      .filter(result => result.success)
      .map(result => result.data);
  }

  getJobsByPrototype(prototypeId: string): DatabaseJob[] {
    const rawJobs = this.statements.getJobsByPrototype.all(prototypeId);
    return rawJobs
      .map(job => DatabaseJobSchema.safeParse(job))
      .filter(result => result.success)
      .map(result => result.data);
  }

  // Checkpoint management methods
  createCheckpoint(checkpoint: Omit<DatabaseCheckpoint, 'id'>): DatabaseCheckpoint {
    const checkpointId = `${checkpoint.prototypeId}_${checkpoint.filename}`;
    
    this.statements.insertCheckpoint.run(
      checkpointId,
      checkpoint.prototypeId,
      checkpoint.filename,
      checkpoint.createdAt,
      checkpoint.jobId || null,
      checkpoint.size
    );
    
    const created = this.getCheckpointById(checkpointId);
    if (!created) throw new Error("Failed to create checkpoint");
    return created;
  }

  getCheckpointById(id: string): DatabaseCheckpoint | undefined {
    // For now, we'll get all checkpoints and find the one we need
    // In production, you'd want a dedicated getCheckpointById query
    const prototypeId = id.substring(0, id.lastIndexOf('_'));
    const checkpoints = this.getCheckpointsByPrototype(prototypeId);
    return checkpoints.find(checkpoint => checkpoint.id === id);
  }

  getCheckpointsByPrototype(prototypeId: string): DatabaseCheckpoint[] {
    const rawCheckpoints = this.statements.getCheckpointsByPrototype.all(prototypeId);
    return rawCheckpoints
      .map(checkpoint => DatabaseCheckpointSchema.safeParse(checkpoint))
      .filter(result => result.success)
      .map(result => result.data);
  }

  deleteCheckpoint(id: string): void {
    this.statements.deleteCheckpoint.run(id);
  }
}
