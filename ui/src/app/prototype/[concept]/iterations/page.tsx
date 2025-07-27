import { notFound } from "next/navigation";
import Link from "next/link";
import PrototypeLayout from "@/components/PrototypeLayout";
import { getPrototype, getAllIterations } from "@/lib/prototypes";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, Eye, GitBranch, Calendar } from "lucide-react";

interface IterationsPageProps {
  params: Promise<{ concept: string }>;
}

export default async function IterationsPage({ params }: IterationsPageProps) {
  const { concept: conceptId } = await params;
  const prototype = await getPrototype(conceptId);

  if (!prototype) {
    notFound();
  }

  const iterations = await getAllIterations(conceptId);
  const latestIteration = iterations[0];

  return (
    <PrototypeLayout>
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Breadcrumb */}
        <nav className="flex items-center space-x-2 text-sm text-neutral-600">
          <Link href="/" className="hover:text-neutral-900 transition-colors">
            Home
          </Link>
          <ChevronRight className="h-4 w-4" />
          <Link href={`/prototype/${conceptId}`} className="hover:text-neutral-900 transition-colors">
            {prototype.title}
          </Link>
          <ChevronRight className="h-4 w-4" />
          <span className="text-neutral-900 font-medium">All Iterations</span>
        </nav>

        {/* Concept Header */}
        <div className="space-y-4">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <h1 className="text-3xl font-bold text-neutral-900">{prototype.title}</h1>
              <p className="text-lg text-neutral-600 max-w-2xl">{prototype.description}</p>
            </div>
            {latestIteration && (
              <Button asChild className="shrink-0">
                <Link href={`/prototype/${conceptId}/${latestIteration.version}`}>
                  <Eye className="h-4 w-4 mr-2" />
                  View Latest
                </Link>
              </Button>
            )}
          </div>

          {/* Tags */}
          <div className="flex flex-wrap gap-2">
            {prototype.tags.map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>
        </div>

        {/* Iterations Section */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <GitBranch className="h-5 w-5 text-neutral-600" />
              <h2 className="text-xl font-semibold text-neutral-900">
                Iterations ({iterations.length})
              </h2>
            </div>
            
            {iterations.length >= 2 && (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/prototype/${conceptId}/compare`}>
                  Compare Latest
                </Link>
              </Button>
            )}
          </div>

          {iterations.length === 0 && (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center py-8">
                  <GitBranch className="h-12 w-12 text-neutral-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-neutral-700 mb-2">
                    No iterations yet
                  </h3>
                  <p className="text-neutral-500 mb-4">
                    Create your first iteration to get started.
                  </p>
                  <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 max-w-md mx-auto">
                    <p className="text-sm text-neutral-600">
                      💡 Create new iteration: <code className="bg-neutral-100 px-2 py-1 rounded text-xs font-mono">/iteration {conceptId} &quot;your idea&quot;</code>
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Iterations Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {iterations.map((iteration, index) => (
              <Card key={iteration.version} className="group hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg flex items-center">
                      {iteration.version}
                      {index === 0 && (
                        <Badge variant="default" className="ml-2 text-xs">
                          Latest
                        </Badge>
                      )}
                    </CardTitle>
                  </div>
                  <CardDescription className="font-medium">
                    {iteration.title}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-neutral-600">{iteration.description}</p>
                  
                  {iteration.notes && (
                    <div className="bg-neutral-50 border border-neutral-200 rounded p-3">
                      <p className="text-xs text-neutral-600">{iteration.notes}</p>
                    </div>
                  )}

                  <div className="flex items-center text-xs text-neutral-500">
                    <Calendar className="h-3 w-3 mr-1" />
                    {new Date(iteration.createdAt).toLocaleDateString()}
                  </div>

                  <Button asChild className="w-full group-hover:bg-neutral-900 transition-colors">
                    <Link href={`/prototype/${conceptId}/${iteration.version}`}>
                      <Eye className="h-4 w-4 mr-2" />
                      View Iteration
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Help Text */}
          {iterations.length > 0 && (
            <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
              <p className="text-sm text-neutral-600">
                💡 Create new iteration: <code className="bg-neutral-100 px-2 py-1 rounded text-xs font-mono">/iteration {conceptId} &quot;your idea&quot;</code>
              </p>
            </div>
          )}
        </div>
      </div>
    </PrototypeLayout>
  );
}