# Design Studio

## Project Overview

Design Studio is a modern prototyping environment built for product designers to create, organize, and iterate on interactive UI experiments. This tool enables rapid prototyping with LLM-assisted code generation, making it easy to explore design concepts and user interactions.

## Core Features

- **Prototype Gallery**: Clean homepage showcasing all prototype experiments in a grid layout
- **Dynamic Routing**: Each prototype lives at `/prototype/[concept]` for easy navigation and sharing
- **Context-Aware Modifications**: Claude remembers recent prototype evolution for better continuity
- **LLM-Ready Structure**: Organized folder structure optimized for AI-assisted code generation
- **Modern Design System**: Inspired by Linear, Figma, and Airbnb's minimal aesthetic
- **Top Toolbar Navigation**: Clean SaaS-style navigation for prototype switching
- **User Scoping**: Private prototype spaces with admin masquerade for debugging

## Technical Stack

- **Framework**: Next.js 15 with App Router
- **Styling**: Tailwind CSS v4 + shadcn/ui components
- **Language**: TypeScript
- **Design System**: Neutral color palette, Inter typography, subtle shadows

## Project Structure

The project is organized into two main areas:

```
design-studio/
├── package.json                    # 🎯 ROOT MONOREPO PACKAGE - single command testing & CI
├── .husky/                         # Pre-commit hooks for test validation
├── ui/                             # Frontend React/Next.js application
│   ├── __tests__/                  # Comprehensive test suite
│   │   ├── components/             # Component behavior tests
│   │   ├── lib/                    # Business logic and API tests
│   │   ├── integration/            # Cross-component integration tests
│   │   └── utils/                  # Reusable test utilities and factories
│   ├── __mocks__/                  # Test mocks (Clerk, MSW handlers)
│   ├── src/app/
│   │   ├── page.tsx                # Homepage with prototype gallery
│   │   ├── prototype/[concept]/page.tsx         # Dynamic prototype viewer
│   │   └── api/                    # Frontend API routes
│   ├── src/components/
│   │   ├── Toolbar.tsx             # Top navigation
│   │   ├── AuthenticatedApiProvider.tsx  # Auth-aware API client setup
│   │   └── ui/                     # shadcn components
│   ├── src/lib/
│   │   ├── simple-api-client.ts    # WebSocket and HTTP API client
│   │   └── esm-transform.ts        # CDN dependency management
│   ├── src/middleware.ts           # Clerk authentication middleware
│   ├── jest.config.js              # Jest configuration
│   ├── package.json
│   └── next.config.ts
└── backend/                        # Backend API server with Claude integration
    ├── __tests__/                  # Production-ready test infrastructure
    │   ├── integration/            # API endpoint integration tests
    │   ├── utils/                  # Test factories and helpers
    │   └── *.test.ts               # Unit tests for core modules
    ├── simple-server.ts            # Express server with WebSocket streaming
    ├── simple-claude-runner.ts     # Direct Claude SDK execution with workspace isolation
    ├── simple-database.ts          # SQLite database with automatic versioning
    ├── auth-middleware.ts          # Clerk JWT authentication with error handling
    ├── eslint.config.mjs           # Enhanced ESLint configuration
    ├── jest.config.js              # Jest configuration
    └── package.json
```

## ⚡ 5-Minute Quick Start

**Get running fast:**
```bash
# Install all dependencies (from root)
npm run install:all

# Start both servers simultaneously  
npm run dev

# Visit http://localhost:3000
```

**That's it.** Frontend runs on :3000, backend on :3001. Create prototypes via the UI.

**Run tests (NEW MONOREPO COMMANDS):**
```bash
# 🎯 SINGLE COMMAND - Test entire monorepo (perfect for CI/pre-commit)
npm test

# Development variants
npm run test:parallel     # Faster parallel testing for dev
npm run test:ui          # Frontend tests only
npm run test:backend     # Backend tests only
npm run test:watch:ui    # Watch mode for UI
npm run test:watch:backend  # Watch mode for backend

# Code quality
npm run lint             # Lint entire monorepo
npm run typecheck        # TypeScript checking across packages
```

## Full Setup

### Frontend (UI)

1. Navigate to the `ui/` directory: `cd ui`
2. Run `npm install` to install dependencies
3. Run `npm run dev` to start the development server
4. Visit `http://localhost:3000` to see the prototype gallery

### Backend 

1. Navigate to the `backend/` directory: `cd backend`
2. Install dependencies: `npm install`
3. Configure environment variables (see `.env.example`)
4. Start the API server: `npm run dev`
5. The UI connects to the backend for Claude-powered prototype generation

#### Production-Ready Architecture

The backend uses a production-ready pre-compilation approach:

- **Pre-compilation Pipeline**: esbuild + Tailwind CSS for optimized JavaScript and CSS
- **WebSocket Streaming**: Real-time streaming for live Claude output (replaced SSE)
- **Context Management**: Sliding window context for prototype evolution (ADR-011)
- **Database Storage**: Compiled assets stored for instant prototype loading
- **Authentication**: Clerk JWT authentication for secure prototype management
- **ESM Rendering**: Browser-native ES modules with CDN dependencies

#### API Endpoints

**WebSocket Streaming (Primary Creation Interface):**
- WebSocket connection for real-time prototype creation and modification with streaming output
- Handles both new prototype creation and existing prototype modifications

**HTTP REST API (Data Access):**
- `GET /api/prototypes` - List all prototypes (authenticated)
- `GET /api/prototypes/:id` - Get single prototype with component code (authenticated)  
- `GET /api/prototypes/:id/history` - Get full prototype version history (authenticated)
- `GET /api/prototypes/:id/history/metadata` - Get version metadata for dropdowns (authenticated)
- `GET /health` - Health check endpoint

**Performance**: 2-3 second prototype loading with instant historical version access.

## 🎨 Prototype Creation

The system uses an optimized command-based creation workflow:

### AI-Powered Creation Process
1. **Natural Language Input**: Users describe prototypes in plain language
2. **Context-Aware Processing**: Claude receives recent prototype evolution for better understanding
3. **Real-time Compilation**: Claude generates code → esbuild bundles → Tailwind compiles CSS
4. **Instant Preview**: Pre-compiled assets render in 2-3 seconds
5. **Version History**: Each modification creates a new version with compiled assets
6. **Universal Compatibility**: ESM modules work on all devices and networks

### Technical Flow
- **Input**: Natural language prototype description or modification command
- **Context Loading**: Recent prototype versions retrieved for modification continuity
- **Workspace Isolation**: Each request runs in isolated temporary directory (`/tmp/design-studio/{uuid}`)
- **Processing**: Claude SDK generates React/TypeScript code with full context awareness
- **Compilation**: esbuild + Tailwind create optimized bundles automatically
- **Automatic Versioning**: Every modification creates new version with compiled assets
- **Storage**: Compiled JavaScript and CSS stored in database for instant loading
- **Rendering**: ESM iframe with CDN dependencies displays result

## Design Principles

- **Minimal**: Clean, uncluttered interface focusing on the prototypes
- **Fast**: Optimized for rapid iteration and LLM code generation
- **Organized**: Clear structure for managing multiple experiments
- **Professional**: Modern SaaS aesthetic suitable for client presentations

## Usage with LLMs

This project is structured to work seamlessly with AI assistants for:
- Generating new prototype ideas
- Creating interactive components
- Exploring design patterns
- Rapid iteration on concepts

The consistent folder structure and naming conventions make it easy for LLMs to understand and extend the codebase.

## 📚 Documentation

**Quick Reference:**
- **[Getting Started](docs/getting-started.md)** - Setup in 15 minutes
- **[How It Works](docs/how-it-works.md)** - Current system architecture 
- **[User Scoping & Masquerade](docs/user-scoping-and-masquerade.md)** - Private user spaces with admin debugging
- **[Current ADRs](docs/decisions/)** - 6 active architectural decisions with implementation references

**For Claude Code users:** This CLAUDE.md contains core project instructions. Check `/docs` for detailed technical documentation.

## ⚡ Key Implementation Files

**Monorepo Setup (NEW):**
- `package.json` - 🎯 **ROOT MONOREPO PACKAGE** - single-command testing, CI integration, Husky setup
- `.husky/pre-commit` - Automatic test validation before commits
- `.gitignore` - Root-level dependency and build artifact exclusions

**Backend (where the magic happens):**
- `backend/simple-claude-runner.ts` - Claude SDK execution, workspace isolation, auto-versioning
- `backend/services/context-manager.ts` - Context window management for prototype continuity (ADR-011)
- `backend/simple-server.ts` - Express + WebSocket streaming with enhanced auth
- `backend/simple-database.ts` - SQLite with compiled assets storage + context methods
- `backend/prompts/claude-prompts.ts` - Centralized Claude prompts with context formatting
- `backend/auth-middleware.ts` - Clerk JWT authentication with robust error handling
- `backend/eslint.config.mjs` - Enhanced ESLint with proper unused variable handling

**Frontend (Domain Services Architecture):**
- `ui/src/lib/services/` - 🎯 **DOMAIN SERVICES** - Business logic layer (463 lines)
  - `PrototypeService.ts` - Prototype modification operations with streaming
  - `CreationService.ts` - New prototype creation workflows  
  - `ErrorRecoveryService.ts` - Automated error recovery
  - `VersionHistoryService.ts` - Version navigation and metadata
- `ui/src/hooks/` - React hooks bridging services to UI state (456 lines)
  - `usePrototypeModification.ts` - Modification state management
  - `usePrototypeCreation.ts` - Creation workflow state
  - `useErrorRecovery.ts` - Error recovery state and feedback
  - `useVersionHistory.ts` - Version navigation state
- `ui/src/app/prototype/[concept]/page.tsx` - Main component (409 lines, 22% reduced)
- `ui/src/lib/simple-api-client.ts` - WebSocket and HTTP API client with authentication
- `ui/src/components/AuthenticatedApiProvider.tsx` - Auth-aware API setup and token management
- `ui/src/components/PrototypeIframe.tsx` - ESM prototype rendering
- `ui/src/components/MasqueradeDropdown.tsx` - Admin user switching interface
- `ui/src/components/MasqueradeProvider.tsx` - Context provider for masquerade state
- `ui/src/components/ClientHeader.tsx` - Client-side header with auth integration
- `ui/src/lib/esm-transform.ts` - CDN dependency management
- `ui/src/middleware.ts` - Clerk authentication middleware with enhanced route matching

**Test Infrastructure:**
- `backend/__tests__/services/context-manager.test.ts` - Context management unit tests (7 comprehensive tests)
- `backend/__tests__/utils/test-factories.ts` - Reusable test data factories
- `ui/__tests__/utils/api-mocks.ts` - MSW API mocking utilities
- `**/jest.config.js` - Production-ready Jest configurations

## 🔄 Ship-With-Docs Workflow

**Before every commit, ask yourself these 3 questions:**

1. **Does CLAUDE.md still describe what exists?** If you changed core architecture, update the descriptions.
2. **Should this be an ADR?** If you made an architectural decision, document it in `/docs/decisions/`
3. **Do the quick-reference files still work?** Check that implementation file references are correct.

**That's it.** Small updates with each change vs big documentation overhauls.

### When You Make Big Changes
- **New system/architecture**: Write new ADR with implementation references
- **Remove old system**: Move ADR to `/docs/decisions/archive/` 
- **API changes**: Update getting-started.md endpoints
- **New key files**: Update the implementation file list above

## Development Standards

**Code Quality:**
- **TypeScript**: Strict mode, no `any` types
- **Architecture**: Follow current ADRs in `/docs/decisions/`  
- **Documentation**: Use the 3-question commit checklist above
- **Performance**: Consider pre-compilation and database impact
- **Testing**: Follow enterprise-grade testing principles (see below)

**Key Focus Areas:**
- Direct Claude SDK execution (not job queues)
- WebSocket streaming for real-time feedback
- Automatic versioning with compiled assets
- Workspace isolation per request

## 🏗️ Domain Services Architecture

The frontend uses a clean **Domain Services + Focused Components** architecture for optimal maintainability and developer experience:

### Service Layer (463 lines)
- **PrototypeService** (114 lines) - Prototype modification operations with streaming
- **CreationService** (109 lines) - New prototype creation with real-time progress
- **ErrorRecoveryService** (95 lines) - Automated compilation/runtime error fixing  
- **VersionHistoryService** (140 lines) - Version navigation and metadata management

### React Hooks Layer (456 lines)
- **usePrototypeModification** (105 lines) - Modification state + streaming integration
- **usePrototypeCreation** (107 lines) - Creation workflow state management
- **useErrorRecovery** (99 lines) - Error recovery state and user feedback
- **useVersionHistory** (145 lines) - Version navigation and history mode state

### Component Layer
- **Focused Components** - Small, single-purpose React components using hooks directly
- **Minimal Props** - Eliminated prop drilling through direct hook usage
- **Clean Separation** - UI logic separate from business logic

**Benefits:**
- **Maintainability**: Clear separation of concerns, easier to understand and modify
- **Testability**: Domain services can be unit tested independently of React
- **Reusability**: Services and hooks can be used across multiple components
- **Developer Experience**: Smaller focused components, faster development cycles

**Architecture Achievement:**
- **Main Component**: Reduced from 522 to 409 lines (22% reduction)
- **Total Architecture**: 1,328 lines properly organized across clean layers
- **Zero Coupling**: Business logic completely separated from UI concerns

## 🧪 Testing Principles

**Core Testing Standards:**
- **Complete Test Isolation**: Every test runs independently with proper setup/teardown
- **No Global Pollution**: Use `jest.spyOn()` with `mockRestore()`, never assign to global objects
- **Meaningful Assertions**: Focus on business logic and user behavior, avoid redundant type checking
- **Production-Ready Patterns**: Follow patterns suitable for enterprise codebases

**Test Organization:**
```
ui/__tests__/
├── components/          # Component behavior tests
├── lib/                # Business logic and API tests  
├── integration/        # Cross-component integration tests
└── utils/              # Reusable test utilities (factories, mocks)
```

**Test Structure Guidelines:**
- **Factory Functions**: Use test data factories instead of hard-coded mock data
- **Focused Tests**: One concept per test, clear test names describing expected behavior
- **Proper Mocking**: Mock external dependencies, not internal implementation details
- **Error Coverage**: Test both happy path and comprehensive error scenarios

**Common Anti-Patterns to Avoid:**
- ❌ Global fetch assignment: `global.fetch = mockFetch`
- ❌ Unsafe window manipulation: `delete window` with `@ts-ignore` 
- ❌ Global console mocking that hides real errors
- ❌ Tests that depend on other tests running first
- ❌ Hard-coded test data that breaks on schema changes
- ❌ Meaningless setup tests like `expect(1+1).toBe(2)`

**Best Practices:**
- ✅ Use `jest.spyOn(global, 'fetch')` with proper cleanup
- ✅ Create reusable test utilities and mock builders
- ✅ Test integration points between auth and API layers
- ✅ Use factory functions for consistent test data generation
- ✅ Write tests that verify actual user-facing behavior
- ✅ Include comprehensive retry logic and error handling tests

**Monorepo Test Commands:**
- `npm test` - 🎯 **PRIMARY** - Run all tests across both packages (sequential, fail-fast)
- `npm run test:parallel` - Run all tests simultaneously (faster for development)
- `npm run test:ui` / `npm run test:backend` - Target specific packages
- `npm run test:watch:ui` / `npm run test:watch:backend` - Watch mode for development
- `npm run test:coverage` - Generate coverage reports for both packages

**Pre-commit Protection:** 
Husky automatically runs `npm test` before every commit, preventing commits with failing tests.

**Quality Bar:** 
- **Zero test pollution** - Tests must not affect each other or leave global state changes
- **Complete isolation** - Each test runs independently with proper setup/teardown
- **Fast execution** - Tests should complete quickly to enable frequent running
- **Deterministic results** - Same test should always produce same result
- **Clear failure messages** - When tests fail, the error should clearly indicate what went wrong

## 🎯 Monorepo Architecture

**Single-Command Testing & CI Integration:**
This project uses a **root package.json** approach for streamlined development and CI workflows.

**Key Benefits:**
- ✅ **`npm test`** - One command tests entire codebase (perfect for pre-commit hooks & CI)
- ✅ **Fail-fast behavior** - Stops immediately on first test failure
- ✅ **Parallel development scripts** - `npm run test:parallel` for faster local dev
- ✅ **Husky pre-commit protection** - Automatically prevents commits with failing tests
- ✅ **Zero configuration** - Works out of the box for new team members

**Root Commands Available:**
```bash
# Testing
npm test                 # Sequential (UI → Backend) - MAIN COMMAND
npm run test:parallel    # Simultaneous execution for speed

# Development  
npm run dev             # Start both servers
npm run install:all     # Install all package dependencies

# Code Quality
npm run lint            # Lint both packages
npm run typecheck       # TypeScript checking across packages
npm run build           # Build both packages

# Package-specific (when needed)
npm run test:ui         # UI tests only
npm run test:backend    # Backend tests only
```

**For CI/CD and Git Hooks:**
Use `npm test` as your primary test command - it provides proper exit codes and fail-fast behavior perfect for automation.