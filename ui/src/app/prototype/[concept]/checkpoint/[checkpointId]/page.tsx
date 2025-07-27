import { notFound } from "next/navigation";
import { getPrototype } from "@/lib/prototypes";
import { getIterationNotes } from "@/lib/notes";
import IterationPageClient from "../../IterationPageClient";

interface CheckpointPageProps {
  params: Promise<{ concept: string; checkpointId: string }>;
}

export default async function CheckpointPage({ params }: CheckpointPageProps) {
  const { concept: conceptId, checkpointId } = await params;
  const prototype = await getPrototype(conceptId);

  if (!prototype) {
    notFound();
  }

  // Create a mock iteration object for the checkpoint
  // Since checkpoints are just different versions of the same prototype
  const checkpointIteration = {
    id: checkpointId,
    prototypeId: conceptId,
    version: checkpointId,
    title: `Checkpoint: ${checkpointId}`,
    description: `Historical version of ${prototype.title}`,
    createdAt: new Date().toISOString(),
    states: [], // Checkpoints don't have state management yet
    metadata: {
      author: 'System',
      tags: ['checkpoint'],
      experimentType: 'checkpoint'
    }
  };

  // Load design notes for the checkpoint (if any)
  const designNotes = await getIterationNotes(conceptId, checkpointId);

  return (
    <IterationPageClient 
      prototype={prototype} 
      iteration={checkpointIteration} 
      designNotes={designNotes} 
      conceptId={conceptId} 
      checkpointId={checkpointId}
      isCurrentCheckpoint={false}
    />
  );
}