# List Design Concepts

Show all existing design concepts in the Design Studio with their details and iterations.

## Task
Read the `/lib/prototypes.ts` file and display a formatted list of all concepts including:
- Concept ID
- Title  
- Description
- Tags
- Number of iterations
- Created/Updated dates
- Route (`/prototype/[concept-id]`)
- Individual iteration details (version, title, date)
- Routes to specific iterations (`/prototype/[concept-id]/[version]`)

## Output Format
For each concept, show:
1. **Concept Overview**: ID, title, description, tags, dates
2. **Iterations List**: All versions with their details
3. **Navigation Links**: Links to concept overview and individual iterations
4. **Helpful Commands**: Show relevant Claude Code commands for the concept

Format the output as a clean, hierarchical list that helps the user understand:
- What concepts exist
- How many iterations each concept has
- How to navigate to specific iterations
- How to create new iterations

## Example Output Structure
```
📁 Design Concepts (2 total)

🎨 starter-form - Starter Form
   Description: A clean, modern web form...
   Tags: [forms, validation, ui]
   Iterations: 1
   Created: 2025-01-17
   
   Iterations:
   └── v1: Initial Version (2025-01-17)
       Route: /prototype/starter-form/v1
   
   Commands:
   💡 Add iteration: /iteration starter-form "your idea"
   🔗 View concept: /prototype/starter-form

🎨 ai-human-support - AI-Human Customer Support
   Description: Collaborative interface...
   Tags: [ai-collaboration, customer-support]
   Iterations: 1
   Created: 2025-01-17
   
   Iterations:
   └── v1: Initial Version (2025-01-17)
       Route: /prototype/ai-human-support/v1
   
   Commands:
   💡 Add iteration: /iteration ai-human-support "your idea"
   🔗 View concept: /prototype/ai-human-support
```

Make the output informative and actionable for the designer.