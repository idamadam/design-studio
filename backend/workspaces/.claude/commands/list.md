# List Design Concepts

Show all existing design concepts in the Design Studio with their details and checkpoint history.

## Task
Examine the prototype directory structure and display a formatted list of all concepts including:
- Concept ID
- Title (from metadata.ts)  
- Description (from metadata.ts)
- Tags (from metadata.ts)
- Number of checkpoints available
- Created date (from metadata.ts)
- Route (`/prototype/[concept-id]`)
- Available checkpoints with timestamps

## Process
1. **Scan prototype directories**: Look for all directories in `/prototypes/` that contain a `current.tsx` file
2. **Read metadata**: Load each concept's `metadata.ts` file for title, description, tags, and created date
3. **Count checkpoints**: Check the `/prototypes/[concept-id]/checkpoints/` directory for preserved history
4. **Check current status**: Verify that `current.tsx` exists and is readable

## Output Format
For each concept, show:
1. **Concept Overview**: ID, title, description, tags, created date
2. **Current Status**: Whether current.tsx exists and checkpoint count
3. **Navigation Links**: Link to concept overview
4. **Helpful Commands**: Show relevant Claude Code commands for the concept

Format the output as a clean, hierarchical list that helps the user understand:
- What concepts exist
- How many checkpoints each concept has preserved
- How to navigate to view prototypes
- How to work with existing concepts

## Example Output Structure
```
📁 Design Concepts (3 total)

🎨 starter-form - Starter Form
   Description: A clean, modern web form for user onboarding
   Tags: [forms, validation, ui]
   Created: 2025-01-27
   Status: ✅ Active (current.tsx exists)
   Checkpoints: 4 preserved versions
   
   Route: /prototype/starter-form
   
   Checkpoint History:
   ├── v1-baseline.tsx (2025-01-26)
   ├── v2-final.tsx (2025-01-26) 
   ├── 2025-07-27-23-39-54.tsx (2025-07-27)
   └── 2025-07-27-before-layout-update.tsx (2025-07-27)
   
   Commands:
   🔍 Analyze states: /analyze-states starter-form
   🎯 Work on prototype: Navigate to starter-form directory

🎨 ai-attention-ui - AI Attention Interface
   Description: Interactive UI demonstrating AI-powered attention patterns
   Tags: [ai-collaboration, attention-ui, interactions]
   Created: 2025-01-26
   Status: ✅ Active (current.tsx exists)
   Checkpoints: 3 preserved versions
   
   Route: /prototype/ai-attention-ui
   
   Checkpoint History:
   ├── v1-baseline.tsx (2025-01-26)
   ├── v2-iteration.tsx (2025-01-26)
   └── v3-final.tsx (2025-01-26)
   
   Commands:
   🔍 Analyze states: /analyze-states ai-attention-ui
   🎯 Work on prototype: Navigate to ai-attention-ui directory

🎨 ai-human-support - AI-Human Customer Support
   Description: Collaborative interface for AI-assisted customer support
   Tags: [ai-collaboration, customer-support, workflow]
   Created: 2025-01-26
   Status: ✅ Active (current.tsx exists)
   Checkpoints: 5 preserved versions
   
   Route: /prototype/ai-human-support
   
   Checkpoint History:
   ├── v1-baseline.tsx (2025-01-26)
   ├── v2-iteration.tsx (2025-01-26)
   ├── v3-iteration.tsx (2025-01-26)
   ├── v4-iteration.tsx (2025-01-26)
   └── v5-final.tsx (2025-01-26)
   
   Commands:
   🔍 Analyze states: /analyze-states ai-human-support
   🎯 Work on prototype: Navigate to ai-human-support directory

💡 Quick Actions:
   📝 Create new concept: /prototype "your idea description"
   🔍 Analyze any concept: /analyze-states [concept-id]
   📂 View this list again: /list
```

## Error Handling
- If no prototypes exist, suggest using `/prototype` to create the first concept
- If metadata.ts is missing, show concept ID with "Missing metadata" note
- If current.tsx is missing, mark concept as "⚠️ Incomplete (missing current.tsx)"
- If checkpoints directory doesn't exist, show "No checkpoints yet"

## Information Prioritization
1. **Active Concepts**: Show concepts with current.tsx first
2. **Recent Activity**: Sort by most recent checkpoint or creation date
3. **Checkpoint Count**: Highlight concepts with rich history
4. **Completeness**: Flag any missing files or incomplete setups

## Workspace Considerations
- When working in an isolated workspace, show the local prototype state
- Indicate if workspace has modifications not yet synced back
- Show both workspace and main directory status if different

## Quick Reference Section
At the end, provide:
- Summary count of total concepts
- Average checkpoints per concept
- Most recently active concept
- Helpful commands for next steps

Make the output informative and actionable for the designer, helping them understand their prototype portfolio and next steps.