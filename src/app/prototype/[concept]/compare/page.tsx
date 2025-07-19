import { notFound } from "next/navigation";
import { getPrototype, getAllIterations } from "@/lib/prototypes";
import ComparePageClient from "./ComparePageClient";

interface ComparePageProps {
  params: Promise<{ concept: string }>;
}

export default async function ComparePage({ params }: ComparePageProps) {
  const { concept: conceptId } = await params;
  const prototype = getPrototype(conceptId);

  if (!prototype) {
    notFound();
  }

  const allIterations = getAllIterations(conceptId);

  return (
    <ComparePageClient 
      prototype={prototype}
      allIterations={allIterations}
      conceptId={conceptId}
    />
  );
}