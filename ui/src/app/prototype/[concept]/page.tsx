import { notFound, redirect } from "next/navigation";
import { getPrototype, getLatestIteration } from "@/lib/prototypes";

interface PrototypePageProps {
  params: Promise<{ concept: string }>;
}

export default async function PrototypePage({ params }: PrototypePageProps) {
  const { concept: conceptId } = await params;
  const prototype = await getPrototype(conceptId);

  if (!prototype) {
    notFound();
  }

  const latestIteration = await getLatestIteration(conceptId);
  
  if (!latestIteration) {
    notFound();
  }

  // Redirect to the latest version
  redirect(`/prototype/${conceptId}/${latestIteration.version}`);
}