import * as fs from 'fs';
import * as path from 'path';

export interface DesignSystem {
  id: string;
  name: string;
  description: string;
  content: string;
}

const DESIGN_SYSTEMS_DIR = __dirname;

/**
 * Load a design system by ID
 */
export async function loadDesignSystem(id: string): Promise<DesignSystem> {
  const filePath = path.join(DESIGN_SYSTEMS_DIR, `${id}.md`);
  
  if (!fs.existsSync(filePath)) {
    console.warn(`Design system '${id}' not found, falling back to default`);
    return loadDesignSystem('default');
  }
  
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return {
      id,
      name: getDisplayName(id),
      description: getDescription(id),
      content
    };
  } catch (error) {
    console.error(`Failed to load design system '${id}':`, error);
    // Fallback to default
    if (id !== 'default') {
      return loadDesignSystem('default');
    }
    throw new Error(`Failed to load default design system: ${error}`);
  }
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