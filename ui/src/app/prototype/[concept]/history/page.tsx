import { notFound } from "next/navigation";
import { getPrototype } from "@/lib/prototypes";
import CheckpointHistoryClient from "./CheckpointHistoryClient";

interface HistoryPageProps {
  params: Promise<{ concept: string }>;
}

export default async function HistoryPage({ params }: HistoryPageProps) {
  const { concept: conceptId } = await params;
  const prototype = await getPrototype(conceptId);

  if (!prototype) {
    notFound();
  }

  return <CheckpointHistoryClient prototype={prototype} conceptId={conceptId} />;
}