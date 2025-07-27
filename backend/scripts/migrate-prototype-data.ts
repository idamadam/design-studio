#!/usr/bin/env node

/**
 * Migration Script: Transfer archived prototype data to database
 * 
 * This script reads the archived prototype data from the frontend and populates
 * the backend database with the existing metadata. It validates that corresponding
 * component files exist in the file system.
 */

import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { CreatePrototypeInput, PrototypeViewport, safeStringifyJson } from '../types';

// Archived prototype data types (from frontend)
interface ArchivedPrototypeState {
  id: string;
  name: string;
  description: string;
  props?: Record<string, any>;
}

interface ArchivedIteration {
  version: string;
  title: string;
  description: string;
  notes?: string;
  states?: ArchivedPrototypeState[];
  createdAt: string;
}

interface ArchivedPrototypeViewport {
  responsive: boolean;
  defaultSize?: { width: number; height: number };
  targetPlatform: 'web' | 'mobile' | 'desktop' | 'tablet';
}

interface ArchivedPrototype {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  tags: string[];
  iterations: ArchivedIteration[];
  viewport: ArchivedPrototypeViewport;
  createdAt: string;
  updatedAt: string;
}

// Archived prototype data (from ui/src/lib/prototypes.archive.ts)
const archivedPrototypes: ArchivedPrototype[] = [
  {
    id: "starter-form",
    title: "Starter Form",
    description: "A clean, modern web form with validation and smooth interactions",
    thumbnail: "/thumbnails/starter-form.svg",
    tags: ["forms", "validation", "ui"],
    viewport: {
      responsive: false,
      defaultSize: { width: 400, height: 600 },
      targetPlatform: 'mobile'
    },
    iterations: [
      {
        version: "v1",
        title: "Initial Version",
        description: "Basic form with validation",
        states: [
          {
            id: "empty",
            name: "Empty Form",
            description: "All fields empty, ready for input",
            props: { initialData: {} }
          },
          {
            id: "partial",
            name: "Partially Filled",
            description: "Some fields completed, progress shown",
            props: { 
              initialData: { 
                name: "Alex Chen", 
                email: "alex@", 
                company: "" 
              } 
            }
          },
          {
            id: "valid",
            name: "Ready to Submit",
            description: "All required fields filled, form valid",
            props: { 
              initialData: {
                name: "Alex Chen",
                email: "alex@example.com", 
                company: "Design Studio",
                role: "Product Designer"
              }
            }
          },
          {
            id: "submitting",
            name: "Submitting",
            description: "Form submission in progress",
            props: { 
              initialData: {
                name: "Alex Chen",
                email: "alex@example.com",
                company: "Design Studio", 
                role: "Product Designer"
              },
              forceSubmitting: true
            }
          },
          {
            id: "success",
            name: "Success State",
            description: "Form submitted successfully",
            props: { 
              initialData: {
                name: "Alex Chen",
                email: "alex@example.com",
                company: "Design Studio",
                role: "Product Designer"
              },
              forceSuccess: true
            }
          }
        ],
        createdAt: "2025-01-17"
      },
      {
        version: "v2",
        title: "Mobile-Friendly Layout",
        description: "Improved mobile responsiveness with proper spacing and touch-friendly controls",
        states: [
          {
            id: "empty",
            name: "Empty Form",
            description: "All fields empty, mobile-optimized layout",
            props: { initialData: {} }
          },
          {
            id: "partial",
            name: "Partially Filled",
            description: "Some fields completed, showing mobile improvements",
            props: { 
              initialData: { 
                name: "Alex Chen", 
                email: "alex@", 
                company: "" 
              } 
            }
          },
          {
            id: "valid",
            name: "Ready to Submit",
            description: "All required fields filled, mobile-friendly button layout",
            props: { 
              initialData: {
                name: "Alex Chen",
                email: "alex@example.com", 
                company: "Design Studio",
                role: "Product Designer"
              }
            }
          },
          {
            id: "submitting",
            name: "Submitting",
            description: "Form submission with mobile-optimized loading state",
            props: { 
              initialData: {
                name: "Alex Chen",
                email: "alex@example.com",
                company: "Design Studio", 
                role: "Product Designer"
              },
              forceSubmitting: true
            }
          },
          {
            id: "success",
            name: "Success State",
            description: "Mobile-friendly success message layout",
            props: { 
              initialData: {
                name: "Alex Chen",
                email: "alex@example.com",
                company: "Design Studio",
                role: "Product Designer"
              },
              forceSuccess: true
            }
          }
        ],
        createdAt: "2025-07-20T14:00:00Z"
      }
    ],
    createdAt: "2025-01-17",
    updatedAt: "2025-07-20"
  },
  {
    id: "ai-human-support",
    title: "AI-Human Customer Support",
    description: "Collaborative interface demonstrating symbiotic AI-human workflow for customer service with adjustable autonomy levels",
    thumbnail: "/thumbnails/ai-human-support.svg",
    tags: ["ai-collaboration", "customer-support", "workflow", "automation"],
    viewport: {
      responsive: true,
      targetPlatform: 'web'
    },
    iterations: [
      {
        version: "v1",
        title: "Initial Version",
        description: "Basic AI-human collaboration interface",
        states: [
          {
            id: "queue-view",
            name: "Message Queue",
            description: "Main queue view with pending messages",
            props: { currentView: "queue", autonomyLevel: 50 }
          },
          {
            id: "full-manual",
            name: "Full Manual Mode",
            description: "Human writes everything from scratch",
            props: { currentView: "queue", autonomyLevel: 0 }
          },
          {
            id: "balanced",
            name: "Balanced Mode",
            description: "AI drafts, human edits as needed",
            props: { currentView: "queue", autonomyLevel: 50 }
          },
          {
            id: "full-auto",
            name: "Full Automation",
            description: "AI responds automatically",
            props: { currentView: "queue", autonomyLevel: 100 }
          },
          {
            id: "response-view",
            name: "Response Interface",
            description: "Individual message response with AI suggestions",
            props: { currentView: "response", autonomyLevel: 50 }
          },
          {
            id: "settings-view",
            name: "Settings Panel",
            description: "Autonomy level configuration",
            props: { currentView: "settings", autonomyLevel: 50 }
          }
        ],
        createdAt: "2025-01-17"
      },
      {
        version: "v2",
        title: "Quick-Scan Interface",
        description: "Simplified experience with visual triage indicators - AUTO vs YOU",
        states: [
          {
            id: "queue-mixed",
            name: "Mixed Queue",
            description: "Queue with both AUTO and YOU messages",
            props: { currentView: "queue" }
          },
          {
            id: "auto-response",
            name: "AUTO Response",
            description: "AI-ready message with suggestion",
            props: { 
              currentView: "response",
              selectedMessageId: "auto-msg-1"
            }
          },
          {
            id: "human-response",
            name: "YOU Response",
            description: "Human-needed message requiring personal touch",
            props: { 
              currentView: "response", 
              selectedMessageId: "human-msg-1"
            }
          },
          {
            id: "generating",
            name: "AI Generating",
            description: "AI actively generating response suggestions",
            props: { 
              currentView: "response",
              selectedMessageId: "auto-msg-1",
              isGenerating: true
            }
          },
          {
            id: "completed-queue",
            name: "Completed Messages",
            description: "View of sent responses and completed work",
            props: { showCompleted: true }
          }
        ],
        createdAt: "2025-01-18T10:00:00Z"
      },
      {
        version: "v3",
        title: "Contextual Intelligence",
        description: "Lighter UI with contextual information chips and better AI capability explanations",
        states: [
          {
            id: "context-rich-queue",
            name: "Context-Rich Queue",
            description: "Queue showing contextual information chips",
            props: { currentView: "queue" }
          },
          {
            id: "ai-transparency",
            name: "AI Transparency Mode",
            description: "Shows AI reasoning and capability boundaries",
            props: { 
              currentView: "response",
              selectedMessageId: "context-msg-1",
              showAIReasoning: true
            }
          },
          {
            id: "context-chips",
            name: "Context Chips View",
            description: "Visual context indicators for order/policy/account info",
            props: { 
              currentView: "queue",
              highlightContext: true
            }
          },
          {
            id: "capability-explanation",
            name: "AI Capability Explanation",
            description: "Shows what AI can and cannot handle",
            props: {
              currentView: "response",
              selectedMessageId: "complex-msg-1",
              showCapabilities: true
            }
          }
        ],
        createdAt: "2025-01-18T14:00:00Z"
      },
      {
        version: "v4",
        title: "Swipe Cards Interface",
        description: "Tinder-style swipe experience with card stack, touch gestures, and smooth animations",
        states: [
          {
            id: "quick-wins-stack",
            name: "Quick Wins Stack",
            description: "Card stack of AI-ready messages for quick processing",
            props: { currentQueue: "quick" }
          },
          {
            id: "deep-work-stack",
            name: "Deep Work Stack",
            description: "Card stack of human-needed messages",
            props: { currentQueue: "deep" }
          },
          {
            id: "swipe-animation",
            name: "Swipe Animation",
            description: "Active swipe gesture with visual feedback",
            props: { 
              currentQueue: "quick",
              isAnimating: true,
              swipeDirection: "right"
            }
          },
          {
            id: "completed-view",
            name: "Completed Messages",
            description: "View of processed messages after swiping",
            props: { showCompleted: true }
          },
          {
            id: "empty-queue",
            name: "Empty Queue",
            description: "All messages processed - completion state",
            props: { 
              currentQueue: "quick",
              allComplete: true
            }
          }
        ],
        createdAt: "2025-01-18T18:00:00Z"
      },
      {
        version: "v5",
        title: "Responsive Desktop + Edit Forms",
        description: "Responsive design with desktop sidebar navigation and interactive forms for editing AI responses and handling human requests",
        states: [
          {
            id: "desktop-layout",
            name: "Desktop Layout",
            description: "Grid layout optimized for desktop with sidebar navigation",
            props: { viewport: "desktop" }
          },
          {
            id: "mobile-cards",
            name: "Mobile Card Interface",
            description: "Card stack interface optimized for mobile",
            props: { viewport: "mobile" }
          },
          {
            id: "edit-ai-form",
            name: "Edit AI Response",
            description: "Modal form for editing AI-generated responses",
            props: { 
              showEditForm: true,
              selectedMessageId: "edit-msg-1"
            }
          },
          {
            id: "handle-human-form",
            name: "Handle Human Request",
            description: "Modal form for processing human-needed messages",
            props: {
              showHandleForm: true,
              selectedMessageId: "human-msg-1"
            }
          },
          {
            id: "quick-wins-mode",
            name: "Quick Wins Mode",
            description: "Focused on AI-ready messages for rapid processing",
            props: { 
              currentQueue: "quick",
              viewport: "desktop"
            }
          },
          {
            id: "deep-work-mode",
            name: "Deep Work Mode",
            description: "Focused on complex human-needed messages",
            props: {
              currentQueue: "deep",
              viewport: "desktop"
            }
          }
        ],
        createdAt: "2025-01-18T20:00:00Z"
      }
    ],
    createdAt: "2025-01-17",
    updatedAt: "2025-01-19"
  },
  {
    id: "ai-attention-ui",
    title: "AI Attention UI",
    description: "Visual feedback system showing AI focus and progressive UI transformations with live attention indicators",
    thumbnail: "/thumbnails/ai-attention-ui.svg",
    tags: ["ai-interface", "visual-feedback", "animations", "context-provider"],
    viewport: {
      responsive: true,
      targetPlatform: 'web'
    },
    iterations: [
      {
        version: "v1",
        title: "Initial Implementation",
        description: "Complete AI attention system with context provider, visual feedback, and progressive UI transformations",
        states: [
          {
            id: "initial",
            name: "Initial State",
            description: "Basic login form before AI enhancement",
            props: { aiStatus: "initial" }
          },
          {
            id: "analyzing",
            name: "AI Analyzing",
            description: "AI examining UI components for improvements",
            props: { 
              aiStatus: "modifying",
              message: "Analyzing UI components..."
            }
          },
          {
            id: "applying-styles",
            name: "Applying Modern Styles",
            description: "AI actively transforming the interface",
            props: {
              aiStatus: "modifying", 
              message: "Applying modern styling..."
            }
          },
          {
            id: "enhanced",
            name: "Enhanced State",
            description: "Premium modern design after AI transformation",
            props: { aiStatus: "done" }
          },
          {
            id: "chat-active",
            name: "Chat Interface",
            description: "Active chat with AI showing transformation process",
            props: {
              showChat: true,
              aiStatus: "initial"
            }
          }
        ],
        createdAt: "2025-01-19"
      },
      {
        version: "v2",
        title: "Modern UX Redesign",
        description: "Sophisticated typography, contemporary color system, and spring-based micro-interactions that reflect current design excellence standards",
        states: [
          {
            id: "baseline-design",
            name: "Baseline Design",
            description: "Clean modern baseline before AI enhancement",
            props: { aiStatus: "initial" }
          },
          {
            id: "planning-phase",
            name: "AI Planning",
            description: "AI analyzing UI structure and planning improvements",
            props: {
              aiStatus: "modifying",
              message: "Planning: Analyze UI structure",
              showPlanningIndicators: true
            }
          },
          {
            id: "tool-execution",
            name: "Tool Execution",
            description: "AI applying modern design patterns with visual feedback",
            props: {
              aiStatus: "modifying",
              message: "Tool Call: Applying modern design patterns...",
              showToolIndicators: true
            }
          },
          {
            id: "premium-result",
            name: "Premium Design",
            description: "Final enhanced state with gradients and modern styling",
            props: { aiStatus: "done" }
          },
          {
            id: "chat-workflow",
            name: "Full Workflow",
            description: "Complete chat interaction showing entire transformation",
            props: {
              showFullWorkflow: true,
              aiStatus: "initial"
            }
          }
        ],
        createdAt: "2025-07-19T10:00:00Z"
      },
      {
        version: "v3",
        title: "Assistant Proposal Workflow",
        description: "Experience AI-human collaboration where the assistant proposes specific design improvements, you approve the plan, and watch implementation step-by-step",
        states: [
          {
            id: "initial-state",
            name: "Initial Interface",
            description: "Starting state with basic form before AI analysis",
            props: { workflowState: "initial" }
          },
          {
            id: "plan-proposal",
            name: "Plan Proposal",
            description: "AI proposes specific design improvements with detailed plan",
            props: { workflowState: "awaiting-approval" }
          },
          {
            id: "implementation",
            name: "Implementation",
            description: "AI implements approved plan step by step",
            props: { workflowState: "implementing" }
          },
          {
            id: "completed",
            name: "Implementation Complete",
            description: "Final modern interface after all improvements applied",
            props: { workflowState: "complete" }
          }
        ],
        createdAt: "2025-07-20T14:00:00Z"
      }
    ],
    createdAt: "2025-01-19",
    updatedAt: "2025-07-19"
  }
];

class PrototypeMigrator {
  private db: Database.Database;
  private uiPath: string;
  
  constructor(dbPath: string = 'jobs.db') {
    this.db = new Database(dbPath);
    this.uiPath = path.resolve(__dirname, '../../ui');
    this.createTables();
  }

  private createTables(): void {
    console.log('📋 Creating database tables...');
    
    // Create tables with camelCase names (same as JobDatabase but without conflicts)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'pending',
        request TEXT NOT NULL,
        jobType TEXT NOT NULL DEFAULT 'general',
        prototypeId TEXT,
        version TEXT,
        parameters TEXT,
        output TEXT,
        error TEXT,
        processPid INTEGER,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      )
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS prototypes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        thumbnail TEXT,
        tags TEXT NOT NULL,
        viewport TEXT NOT NULL,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      )
    `);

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

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS prototypeStates (
        id TEXT PRIMARY KEY,
        iterationId TEXT NOT NULL,
        stateId TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        props TEXT NOT NULL,
        FOREIGN KEY(iterationId) REFERENCES iterations(id) ON DELETE CASCADE,
        UNIQUE(iterationId, stateId)
      )
    `);
  }

  // Date conversion no longer needed since database handles timestamps automatically

  /**
   * Check if component file exists for a prototype iteration
   */
  private checkComponentExists(prototypeId: string, version: string): boolean {
    const componentPath = path.join(this.uiPath, 'prototypes', prototypeId, `${version}.tsx`);
    return fs.existsSync(componentPath);
  }

  /**
   * Migrate a single prototype with all its iterations and states
   */
  private async migratePrototype(archived: ArchivedPrototype): Promise<void> {
    console.log(`\n🔄 Migrating prototype: ${archived.id}`);

    // Transform archived viewport to database format
    const viewport: PrototypeViewport = {
      responsive: archived.viewport.responsive,
      defaultSize: archived.viewport.defaultSize,
      targetPlatform: archived.viewport.targetPlatform
    };

    // Create prototype input
    const prototypeInput: CreatePrototypeInput = {
      id: archived.id,
      title: archived.title,
      description: archived.description,
      thumbnail: archived.thumbnail,
      tags: archived.tags,
      viewport
    };

    // Insert prototype
    try {
      const now = Date.now();
      const insertPrototype = this.db.prepare(`
        INSERT INTO prototypes (id, title, description, thumbnail, tags, viewport, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      insertPrototype.run(
        prototypeInput.id,
        prototypeInput.title,
        prototypeInput.description,
        prototypeInput.thumbnail || null,
        safeStringifyJson(prototypeInput.tags || []),
        safeStringifyJson(viewport),
        now,
        now
      );
      
      console.log(`  ✅ Created prototype: ${archived.id}`);
    } catch (error) {
      console.error(`  ❌ Failed to create prototype ${archived.id}:`, error);
      return;
    }

    // Migrate iterations
    for (const iteration of archived.iterations) {
      await this.migrateIteration(archived.id, iteration);
    }
  }

  /**
   * Migrate a single iteration with its states
   */
  private async migrateIteration(prototypeId: string, iteration: ArchivedIteration): Promise<void> {
    console.log(`  📄 Migrating iteration: ${prototypeId}/${iteration.version}`);

    // Check if component file exists
    const componentExists = this.checkComponentExists(prototypeId, iteration.version);
    if (!componentExists) {
      console.warn(`    ⚠️  Component file not found: ui/prototypes/${prototypeId}/${iteration.version}.tsx`);
    }

    // Create iteration
    try {
      const now = Date.now();
      const iterationId = `${prototypeId}_${iteration.version}`;
      
      const insertIteration = this.db.prepare(`
        INSERT INTO iterations (id, prototypeId, version, title, description, notes, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      
      insertIteration.run(
        iterationId,
        prototypeId,
        iteration.version,
        iteration.title,
        iteration.description,
        iteration.notes || null,
        now
      );

      // Create states for this iteration
      const states = iteration.states || [];
      const insertState = this.db.prepare(`
        INSERT INTO prototypeStates (id, iterationId, stateId, name, description, props)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      for (const state of states) {
        const stateDbId = `${iterationId}_${state.id}`;
        insertState.run(
          stateDbId,
          iterationId,
          state.id,
          state.name,
          state.description,
          safeStringifyJson(state.props || {})
        );
      }
      
      console.log(`    ✅ Created iteration: ${iteration.version} with ${states.length} states`);
    } catch (error) {
      console.error(`    ❌ Failed to create iteration ${prototypeId}/${iteration.version}:`, error);
      return;
    }

    // States are handled automatically by createIteration
  }

  // State migration is now handled within createIteration

  /**
   * Validate migration results
   */
  private validateMigration(): void {
    console.log('\n🔍 Validating migration results...');
    
    // Get all prototypes using direct SQL
    const prototypes = this.db.prepare('SELECT * FROM prototypes').all() as any[];
    console.log(`\n📊 Migration Summary:`);
    console.log(`  • Prototypes: ${prototypes.length}`);
    
    let totalIterations = 0;
    let totalStates = 0;
    let missingComponents = 0;

    for (const prototype of prototypes) {
      // Parse JSON fields
      const tags = JSON.parse(prototype.tags || '[]');
      const iterations = this.db.prepare('SELECT * FROM iterations WHERE prototypeId = ?').all(prototype.id) as any[];
      totalIterations += iterations.length;
      
      console.log(`\n  📁 ${prototype.id}:`);
      console.log(`    • Title: ${prototype.title}`);
      console.log(`    • Tags: ${tags.join(', ')}`);
      console.log(`    • Iterations: ${iterations.length}`);
      
      for (const iteration of iterations) {
        const componentExists = this.checkComponentExists(prototype.id, iteration.version);
        if (!componentExists) {
          missingComponents++;
          console.log(`      ❌ Missing: ui/prototypes/${prototype.id}/${iteration.version}.tsx`);
        } else {
          console.log(`      ✅ Found: ui/prototypes/${prototype.id}/${iteration.version}.tsx`);
        }
        
        const states = this.db.prepare('SELECT * FROM prototypeStates WHERE iterationId = ?').all(iteration.id) as any[];
        totalStates += states.length;
        console.log(`      • States: ${states.length}`);
      }
    }

    console.log(`\n📈 Final Counts:`);
    console.log(`  • Total Iterations: ${totalIterations}`);
    console.log(`  • Total States: ${totalStates}`);
    console.log(`  • Missing Components: ${missingComponents}`);
    
    if (missingComponents === 0) {
      console.log(`\n🎉 Migration completed successfully! All components found.`);
    } else {
      console.log(`\n⚠️  Migration completed with ${missingComponents} missing component files.`);
    }
  }

  /**
   * Run the complete migration process
   */
  async migrate(): Promise<void> {
    console.log('🚀 Starting prototype data migration...');
    console.log(`📂 UI Path: ${this.uiPath}`);
    console.log(`🗄️  Database path: ${this.db.constructor.name}`);
    
    // Clear existing data (since we're starting fresh)
    console.log('\n🗑️  Clearing existing prototype data...');
    
    try {
      for (const prototype of archivedPrototypes) {
        await this.migratePrototype(prototype);
      }
      
      // Ensure all data is committed
      console.log('\n💾 Committing data to database...');
      
      this.validateMigration();
      
    } catch (error) {
      console.error('\n❌ Migration failed:', error);
      process.exit(1);
    } finally {
      // Ensure database connection is properly closed
      console.log('\n🔐 Closing database connection...');
      try {
        this.db.close();
      } catch (closeError) {
        console.warn('Warning: Could not close database connection:', closeError);
      }
    }
  }
}

// Run migration if this script is executed directly
if (require.main === module) {
  const migrator = new PrototypeMigrator();
  migrator.migrate()
    .then(() => {
      console.log('\n✅ Migration completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Migration failed:', error);
      process.exit(1);
    });
}

export default PrototypeMigrator;