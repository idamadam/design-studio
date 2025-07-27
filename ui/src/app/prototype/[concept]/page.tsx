import { notFound } from "next/navigation";
import { getPrototype } from "@/lib/prototypes";
import { getCurrentPrototype } from "@/lib/prototypes";
import { getIterationNotes } from "@/lib/notes";
import IterationPageClient from "./IterationPageClient";

interface PrototypePageProps {
  params: Promise<{ concept: string }>;
}

export default async function PrototypePage({ params }: PrototypePageProps) {
  const { concept: conceptId } = await params;
  const prototype = await getPrototype(conceptId);

  if (!prototype) {
    notFound();
  }

  // Load current prototype instead of specific version
  const currentPrototype = await getCurrentPrototype(conceptId);
  
  if (!currentPrototype) {
    notFound();
  }

  // Load design notes for current prototype
  const designNotes = await getIterationNotes(conceptId, 'current');

  return (
    <IterationPageClient 
      prototype={prototype} 
      iteration={currentPrototype} 
      currentIndex={0} 
      allIterations={[currentPrototype]} 
      designNotes={designNotes} 
      conceptId={conceptId} 
      version="current" 
    />
  );
}