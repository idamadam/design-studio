export interface Iteration {
  version: string;
  title: string;
  description: string;
  notes?: string;
  createdAt: string;
}

export interface PrototypeViewport {
  responsive: boolean;
  defaultSize?: { width: number; height: number };
  targetPlatform: 'web' | 'mobile' | 'desktop' | 'tablet';
}

export interface DesignConcept {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  tags: string[];
  iterations: Iteration[];
  viewport: PrototypeViewport;
  createdAt: string;
  updatedAt: string;
}

// Backwards compatibility
export type Prototype = DesignConcept;

export const concepts: DesignConcept[] = [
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
        createdAt: "2025-01-17"
      }
    ],
    createdAt: "2025-01-17",
    updatedAt: "2025-01-17"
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
        createdAt: "2025-01-17"
      },
      {
        version: "v2",
        title: "Quick-Scan Interface",
        description: "Simplified experience with visual triage indicators - AUTO vs YOU",
        createdAt: "2025-01-18T10:00:00Z"
      },
      {
        version: "v3",
        title: "Contextual Intelligence",
        description: "Lighter UI with contextual information chips and better AI capability explanations",
        createdAt: "2025-01-18T14:00:00Z"
      },
      {
        version: "v4",
        title: "Swipe Cards Interface",
        description: "Tinder-style swipe experience with card stack, touch gestures, and smooth animations",
        createdAt: "2025-01-18T18:00:00Z"
      }
    ],
    createdAt: "2025-01-17",
    updatedAt: "2025-01-18"
  }
];

// Backwards compatibility
export const prototypes: Prototype[] = concepts;

// Concept functions
export function getConcept(id: string): DesignConcept | undefined {
  return concepts.find(c => c.id === id);
}

export function getAllConcepts(): DesignConcept[] {
  return concepts.sort((a, b) => 
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getConceptsByTag(tag: string): DesignConcept[] {
  return concepts.filter(c => c.tags.includes(tag));
}

export function addConcept(concept: Omit<DesignConcept, 'createdAt' | 'updatedAt'>): void {
  const now = new Date().toISOString().split('T')[0];
  concepts.push({
    ...concept,
    createdAt: now,
    updatedAt: now
  });
}

export function updateConcept(id: string, updates: Partial<DesignConcept>): void {
  const index = concepts.findIndex(c => c.id === id);
  if (index !== -1) {
    concepts[index] = {
      ...concepts[index],
      ...updates,
      updatedAt: new Date().toISOString().split('T')[0]
    };
  }
}

// Iteration functions
export function getIteration(conceptId: string, version: string): Iteration | undefined {
  const concept = getConcept(conceptId);
  return concept?.iterations.find(i => i.version === version);
}

export function addIteration(conceptId: string, iteration: Omit<Iteration, 'createdAt'>): void {
  const conceptIndex = concepts.findIndex(c => c.id === conceptId);
  if (conceptIndex !== -1) {
    const now = new Date().toISOString().split('T')[0];
    concepts[conceptIndex].iterations.push({
      ...iteration,
      createdAt: now
    });
    concepts[conceptIndex].updatedAt = now;
  }
}

export function getLatestIteration(conceptId: string): Iteration | undefined {
  const concept = getConcept(conceptId);
  if (!concept || concept.iterations.length === 0) return undefined;
  
  return concept.iterations.sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )[0];
}

export function getAllIterations(conceptId: string): Iteration[] {
  const concept = getConcept(conceptId);
  return concept?.iterations.sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  ) || [];
}

// Backwards compatibility functions
export function getPrototype(id: string): Prototype | undefined {
  return getConcept(id);
}

export function getAllPrototypes(): Prototype[] {
  return getAllConcepts();
}

export function getPrototypesByTag(tag: string): Prototype[] {
  return getConceptsByTag(tag);
}

export function addPrototype(prototype: Omit<Prototype, 'createdAt' | 'updatedAt'>): void {
  addConcept(prototype);
}

export function updatePrototype(id: string, updates: Partial<Prototype>): void {
  updateConcept(id, updates);
}