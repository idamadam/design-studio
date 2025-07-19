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

export interface Prototype {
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

export const prototypes: Prototype[] = [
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
      },
      {
        version: "v5",
        title: "Responsive Desktop + Edit Forms",
        description: "Responsive design with desktop sidebar navigation and interactive forms for editing AI responses and handling human requests",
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
        createdAt: "2025-01-19"
      },
      {
        version: "v2",
        title: "Modern UX Redesign",
        description: "Sophisticated typography, contemporary color system, and spring-based micro-interactions that reflect current design excellence standards",
        createdAt: "2025-07-19T10:00:00Z"
      },
      {
        version: "v3",
        title: "Progressive Form Enhancement",
        description: "Watch a drab form transform step-by-step as AI applies modern design principles with progressive visual improvements",
        createdAt: "2025-07-19T14:00:00Z"
      }
    ],
    createdAt: "2025-01-19",
    updatedAt: "2025-07-19"
  }
];

// Prototype functions
export function getPrototype(id: string): Prototype | undefined {
  return prototypes.find(p => p.id === id);
}

export function getAllPrototypes(): Prototype[] {
  return prototypes.sort((a, b) => 
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getPrototypesByTag(tag: string): Prototype[] {
  return prototypes.filter(p => p.tags.includes(tag));
}

export function addPrototype(prototype: Omit<Prototype, 'createdAt' | 'updatedAt'>): void {
  const now = new Date().toISOString().split('T')[0];
  prototypes.push({
    ...prototype,
    createdAt: now,
    updatedAt: now
  });
}

export function updatePrototype(id: string, updates: Partial<Prototype>): void {
  const index = prototypes.findIndex(p => p.id === id);
  if (index !== -1) {
    prototypes[index] = {
      ...prototypes[index],
      ...updates,
      updatedAt: new Date().toISOString().split('T')[0]
    };
  }
}

// Iteration functions
export function getIteration(prototypeId: string, version: string): Iteration | undefined {
  const prototype = getPrototype(prototypeId);
  return prototype?.iterations.find(i => i.version === version);
}

export function addIteration(prototypeId: string, iteration: Omit<Iteration, 'createdAt'>): void {
  const prototypeIndex = prototypes.findIndex(p => p.id === prototypeId);
  if (prototypeIndex !== -1) {
    const now = new Date().toISOString().split('T')[0];
    prototypes[prototypeIndex].iterations.push({
      ...iteration,
      createdAt: now
    });
    prototypes[prototypeIndex].updatedAt = now;
  }
}

export function getLatestIteration(prototypeId: string): Iteration | undefined {
  const prototype = getPrototype(prototypeId);
  if (!prototype || prototype.iterations.length === 0) return undefined;
  
  return prototype.iterations.sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )[0];
}

export function getAllIterations(prototypeId: string): Iteration[] {
  const prototype = getPrototype(prototypeId);
  return prototype?.iterations.sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  ) || [];
}