import { notFound } from "next/navigation";
import { getPrototype, getIteration, getAllIterations } from "@/lib/prototypes";
import { getIterationNotes } from "@/lib/notes";
import IterationPageClient from "./IterationPageClient";

interface IterationPageProps {
  params: Promise<{ concept: string; version: string }>;
}

export default async function IterationPage({ params }: IterationPageProps) {
  const { concept: conceptId, version } = await params;
  const prototype = await getPrototype(conceptId);
  const iteration = await getIteration(conceptId, version);

  if (!prototype || !iteration) {
    notFound();
  }

  const allIterations = await getAllIterations(conceptId);
  const currentIndex = allIterations.findIndex(i => i.version === version);

  // Load design notes for this iteration
  const designNotes = await getIterationNotes(conceptId, version);

  return (
    <IterationPageClient 
      prototype={prototype} 
      iteration={iteration} 
      currentIndex={currentIndex} 
      allIterations={allIterations} 
      designNotes={designNotes} 
      conceptId={conceptId} 
      version={version} 
    />
  );
}