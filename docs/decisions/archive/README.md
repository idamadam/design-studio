# Archived Architecture Decision Records

This directory contains ADRs for architectural decisions that were either superseded by later implementations or never fully implemented.

## What's Archived Here

### ADR-001: Job-Centric Architecture
- **Status**: Superseded by ADR-005 (Backend Radical Simplification)  
- **Evolution**: Job system concepts evolved into direct Claude SDK execution
- **Current Implementation**: `backend/simple-claude-runner.ts` uses direct execution model

### ADR-004: Unified Database Architecture  
- **Status**: Not Implemented
- **Decision**: Hybrid file/database approach preferred over pure database storage
- **Current Implementation**: Database stores metadata + compiled assets, preserves file-based development

### ADR-006: WebContainers Migration
- **Status**: Superseded by ADR-008 (Pre-compilation System)
- **Evolution**: WebContainers implemented but replaced due to performance issues
- **Current Implementation**: Pre-compilation with esbuild + Tailwind for 2-3s loading vs 20+ seconds

## For Current Architecture

See the main `/docs/decisions/` directory for currently active architectural decisions:
- **ADR-002**: Workspace Isolation (IMPLEMENTED)
- **ADR-003**: Auto-Checkpointing (IMPLEMENTED) 
- **ADR-005**: Backend Radical Simplification (IMPLEMENTED)
- **ADR-007**: Authentication System (IMPLEMENTED)
- **ADR-008**: Pre-compilation System (IMPLEMENTED)
- **ADR-009**: WebSocket Streaming (IMPLEMENTED)

## Why Archive Instead of Delete?

These decisions represent important learning and context:
- **ADR-001**: Documents the reasoning behind job-based architecture and its evolution
- **ADR-004**: Explains why pure database approach was considered but rejected  
- **ADR-006**: Captures the WebContainers experiment and why it was ultimately replaced

This historical context helps understand why the current system is designed the way it is.