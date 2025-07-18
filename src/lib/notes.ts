import { promises as fs } from 'fs';
import { join } from 'path';

export interface DesignNotes {
  prototypeId: string;
  version: string;
  content: string;
  lastModified: Date;
}

export interface PrototypeDocumentation {
  prototypeId: string;
  content: string;
  lastModified: Date;
}

const PROTOTYPES_DIR = join(process.cwd(), 'prototypes');

export async function getIterationNotes(prototypeId: string, version: string): Promise<DesignNotes | null> {
  try {
    const notesPath = join(PROTOTYPES_DIR, prototypeId, `${version}.notes.md`);
    const content = await fs.readFile(notesPath, 'utf-8');
    const stats = await fs.stat(notesPath);
    
    return {
      prototypeId,
      version,
      content,
      lastModified: stats.mtime
    };
  } catch (error) {
    console.warn(`Notes not found for ${prototypeId}/${version}:`, error);
    return null;
  }
}

export async function getPrototypeDocumentation(prototypeId: string): Promise<PrototypeDocumentation | null> {
  try {
    const conceptPath = join(PROTOTYPES_DIR, prototypeId, 'concept.md');
    const content = await fs.readFile(conceptPath, 'utf-8');
    const stats = await fs.stat(conceptPath);
    
    return {
      prototypeId,
      content,
      lastModified: stats.mtime
    };
  } catch (error) {
    console.warn(`Prototype documentation not found for ${prototypeId}:`, error);
    return null;
  }
}

export async function saveIterationNotes(prototypeId: string, version: string, content: string): Promise<void> {
  const notesPath = join(PROTOTYPES_DIR, prototypeId, `${version}.notes.md`);
  await fs.writeFile(notesPath, content, 'utf-8');
}

export async function savePrototypeDocumentation(prototypeId: string, content: string): Promise<void> {
  const conceptPath = join(PROTOTYPES_DIR, prototypeId, 'concept.md');
  await fs.writeFile(conceptPath, content, 'utf-8');
}

export async function getAllIterationNotes(prototypeId: string): Promise<DesignNotes[]> {
  try {
    const conceptDir = join(PROTOTYPES_DIR, prototypeId);
    const files = await fs.readdir(conceptDir);
    const noteFiles = files.filter(file => file.endsWith('.notes.md'));
    
    const notes = await Promise.all(
      noteFiles.map(async (file) => {
        const version = file.replace('.notes.md', '');
        return await getIterationNotes(prototypeId, version);
      })
    );
    
    return notes.filter((note): note is DesignNotes => note !== null);
  } catch (error) {
    console.warn(`Could not read notes for prototype ${prototypeId}:`, error);
    return [];
  }
}

// Helper function to parse notes content into structured data
export interface ParsedNotes {
  designGoals?: string[];
  keyDecisions?: string[];
  tradeoffs?: string[];
  learnings?: string[];
  nextSteps?: string[];
  rawContent: string;
}

export function parseNotes(content: string): ParsedNotes {
  const sections: ParsedNotes = { rawContent: content };
  
  // Simple markdown parsing - extract bullet points from sections
  const extractBullets = (sectionName: string): string[] => {
    const regex = new RegExp(`## ${sectionName}([\\s\\S]*?)(?=## |$)`, 'i');
    const match = content.match(regex);
    if (!match) return [];
    
    const sectionContent = match[1];
    const bullets = sectionContent
      .split('\n')
      .filter(line => line.trim().startsWith('-'))
      .map(line => line.trim().substring(1).trim());
    
    return bullets;
  };
  
  sections.designGoals = extractBullets('Design Goals');
  sections.keyDecisions = extractBullets('Key Decisions');
  sections.tradeoffs = extractBullets('Trade-offs');
  sections.learnings = extractBullets('What Worked|What Could Be Improved');
  sections.nextSteps = extractBullets('Next Iteration Ideas');
  
  return sections;
}