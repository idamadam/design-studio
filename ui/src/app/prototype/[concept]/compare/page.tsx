import { notFound } from "next/navigation";
import { getPrototype, getAllIterations } from "@/lib/prototypes";
import ComparePageClient from "./ComparePageClient";

interface ComparePageProps {
  params: Promise<{ concept: string }>;
}

export default async function ComparePage({ params }: ComparePageProps) {
  const { concept: conceptId } = await params;
  const prototype = await getPrototype(conceptId);

  if (!prototype) {
    notFound();
  }

  const allIterations = await getAllIterations(conceptId);

  return (
    <ComparePageClient 
      prototype={prototype}
      allIterations={allIterations}
      conceptId={conceptId}
    />
  );
}