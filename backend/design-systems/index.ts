import { defaultDesignSystem } from './default';
import { kaizenDesignSystem } from './kaizen';

export interface DesignSystem {
  id: string;
  name: string;
  description: string;
  content: string;
}

const DESIGN_SYSTEMS: Record<string, string> = {
  default: defaultDesignSystem,
  kaizen: kaizenDesignSystem,
};

/**
 * Load a design system by ID
 */
export async function loadDesignSystem(id: string): Promise<DesignSystem> {
  const content = DESIGN_SYSTEMS[id];
  
  if (!content) {
    console.warn(`Design system '${id}' not found, falling back to default`);
    if (id !== 'default') {
      return loadDesignSystem('default');
    }
    throw new Error(`Default design system not found`);
  }
  
  return {
    id,
    name: getDisplayName(id),
    description: getDescription(id),
    content
  };
}

/**
 * Get all available design systems
 */
export function getAvailableDesignSystems(): Array<{id: string, name: string, description: string}> {
  return [
    {
      id: 'default',
      name: 'Default',
      description: 'Clean, modern UI'
    },
    {
      id: 'kaizen',
      name: 'Kaizen',
      description: 'Culture Amp design'
    }
  ];
}

/**
 * Get display name for a design system ID
 */
function getDisplayName(id: string): string {
  const names: Record<string, string> = {
    'default': 'Default',
    'kaizen': 'Kaizen'
  };
  return names[id] || id;
}

/**
 * Get description for a design system ID
 */
function getDescription(id: string): string {
  const descriptions: Record<string, string> = {
    'default': 'Clean, modern UI with shadcn/ui components',
    'kaizen': 'Culture Amp\'s design system with enterprise-focused patterns'
  };
  return descriptions[id] || 'Custom design system';
}

/**
 * Validate if a design system ID is supported
 */
export function isValidDesignSystem(id: string): boolean {
  return getAvailableDesignSystems().some(ds => ds.id === id);
}