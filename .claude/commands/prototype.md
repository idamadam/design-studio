# Create New Design Concept

You are helping a product designer create a new design concept in their Design Studio.

## Current Project Context
This is a Next.js 15 design studio with:
- shadcn/ui components for clean, modern UI
- Tailwind CSS for styling
- TypeScript for type safety
- Dynamic routing at `/prototype/[concept]/[version]`
- Concept/iteration hierarchy for managing design variations

## Your Task
The user wants to create a new design concept with the following idea: $ARGUMENTS

## Process
1. **Generate a concept ID**: Create a kebab-case ID from their idea (e.g., "dashboard-analytics" or "mobile-onboarding")

2. **Create all necessary files**:
   - `/prototypes/[concept-id]/v1.tsx` - Main React component for initial iteration
   - `/prototypes/[concept-id]/v1.notes.md` - Design decision log for v1
   - `/prototypes/[concept-id]/concept.md` - Overall concept documentation
   - `/prototypes/[concept-id]/components/` - Directory for prototype-specific components
   - `/public/thumbnails/[concept-id].svg` - Simple SVG thumbnail
   - Update `/lib/prototypes.ts` - Add new concept to the concepts array with initial v1 iteration
   - Update `/src/app/prototype/[concept]/[version]/page.tsx` - Add component import to registry

3. **Build the prototype**: Create a functional React component that demonstrates their idea using:
   - shadcn/ui components (Button, Card, Input, Select, Badge, etc.)
   - Tailwind CSS classes
   - Responsive design principles
   - Modern interactions and animations
   - Create prototype-specific components in the `/prototypes/[concept-id]/components/` directory when needed

4. **Set up concept structure**: Add the concept to the registry with:
   - Initial v1 iteration
   - Clear title and description
   - Relevant tags
   - Current date stamps (use ISO format: "2025-07-19T14:00:00Z")

5. **Create design documentation**:
   - Write comprehensive design notes for v1 including design goals, key decisions, trade-offs, and learnings
   - Document the overall concept vision and exploration areas
   - Include ideas for future iterations

6. **Ask for specifics**: After creating the initial structure, ask what specific functionality, interactions, or features they want to add to make it more interactive and engaging.

## Design Guidelines
- Use Linear/Figma/Airbnb inspired minimal aesthetic
- Neutral color palette with subtle shadows
- Clean typography (Inter font)
- Smooth hover states and transitions
- Professional, modern SaaS feel

## Example Prototype Ideas
- Dashboard with charts and metrics
- Mobile app onboarding flow
- E-commerce product page
- Social media feed interface
- Task management interface
- Form wizard with steps
- Data visualization
- Chat interface
- Calendar/scheduling tool
- File upload interface

Start by understanding their idea and then build a complete, functional prototype that demonstrates the concept.