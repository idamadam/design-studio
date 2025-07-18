'use client';

import { notFound } from "next/navigation";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PrototypeLayout from "@/components/PrototypeLayout";
import { getPrototype, getAllIterations } from "@/lib/prototypes";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronRight, ArrowLeft, Calendar, GitBranch } from "lucide-react";
import { Suspense, useEffect, useState } from "react";

// Import prototype components
import StarterFormV1 from "../../../../../prototypes/starter-form/v1";
import AIHumanSupportV1 from "../../../../../prototypes/ai-human-support/v1";
import AIHumanSupportV2 from "../../../../../prototypes/ai-human-support/v2";
import AIHumanSupportV3 from "../../../../../prototypes/ai-human-support/v3";
import AIHumanSupportV4 from "../../../../../prototypes/ai-human-support/v4";

// Component registry organized by concept and version
const prototypeComponents: Record<string, Record<string, React.ComponentType>> = {
  "starter-form": {
    "v1": StarterFormV1,
  },
  "ai-human-support": {
    "v1": AIHumanSupportV1,
    "v2": AIHumanSupportV2,
    "v3": AIHumanSupportV3,
    "v4": AIHumanSupportV4,
  }
};

interface ComparePageProps {
  params: Promise<{ concept: string }>;
}

export default function ComparePage({ params }: ComparePageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [conceptId, setConceptId] = useState<string>('');
  
  useEffect(() => {
    params.then(({ concept }) => setConceptId(concept));
  }, [params]);
  
  if (!conceptId) {
    return <div>Loading...</div>;
  }
  
  const v1 = searchParams.get('v1');
  const v2 = searchParams.get('v2');
  
  const prototype = getPrototype(conceptId);

  if (!prototype) {
    notFound();
  }

  const allIterations = getAllIterations(conceptId);
  
  if (allIterations.length < 2) {
    return (
      <PrototypeLayout>
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Navigation */}
          <nav className="flex items-center space-x-2 text-sm text-neutral-600">
            <Link href="/" className="hover:text-neutral-900 transition-colors">
              Home
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/prototype/${conceptId}`} className="hover:text-neutral-900 transition-colors">
              {prototype.title}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-neutral-900 font-medium">Compare</span>
          </nav>

          <div className="text-center py-12">
            <GitBranch className="h-12 w-12 text-neutral-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-neutral-900 mb-4">
              Need More Iterations
            </h2>
            <p className="text-neutral-600 mb-6">
              You need at least 2 iterations to compare. This concept currently has {allIterations.length} iteration{allIterations.length !== 1 ? 's' : ''}.
            </p>
            <div className="space-y-3">
              <Button asChild>
                <Link href={`/prototype/${conceptId}`}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Concept
                </Link>
              </Button>
              <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 max-w-md mx-auto">
                <p className="text-sm text-neutral-600">
                  💡 Create new iteration: <code className="bg-neutral-100 px-2 py-1 rounded text-xs font-mono">/iteration {conceptId} &quot;your idea&quot;</code>
                </p>
              </div>
            </div>
          </div>
        </div>
      </PrototypeLayout>
    );
  }

  // Default to comparing the two most recent iterations
  const version1 = v1 || allIterations[1]?.version || allIterations[0]?.version;
  const version2 = v2 || allIterations[0]?.version;
  
  const iteration1 = allIterations.find(i => i.version === version1);
  const iteration2 = allIterations.find(i => i.version === version2);

  if (!iteration1 || !iteration2) {
    notFound();
  }

  const getPrototypeComponent = (version: string) => prototypeComponents[conceptId]?.[version];

  const updateVersion = (param: 'v1' | 'v2', version: string) => {
    const newSearchParams = new URLSearchParams(searchParams.toString());
    newSearchParams.set(param, version);
    router.push(`/prototype/${conceptId}/compare?${newSearchParams.toString()}`);
  };

  return (
    <PrototypeLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Navigation */}
        <nav className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm text-neutral-600">
            <Link href="/" className="hover:text-neutral-900 transition-colors">
              Home
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/prototype/${conceptId}`} className="hover:text-neutral-900 transition-colors">
              {prototype.title}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-neutral-900 font-medium">Compare</span>
          </div>

          <Button variant="outline" asChild>
            <Link href={`/prototype/${conceptId}`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Concept
            </Link>
          </Button>
        </nav>

        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-neutral-900">Compare Iterations</h1>
          <p className="text-neutral-600">{prototype.title}</p>
        </div>

        {/* Version Selectors */}
        <div className="flex items-center justify-center space-x-4">
          <div className="flex items-center space-x-2">
            <span className="text-sm text-neutral-600">Compare:</span>
            <Select value={version1} onValueChange={(value) => updateVersion('v1', value)}>
              <SelectTrigger className="w-32">
                <SelectValue placeholder="Version 1" />
              </SelectTrigger>
              <SelectContent>
                {allIterations.map((iteration) => (
                  <SelectItem key={iteration.version} value={iteration.version}>
                    {iteration.version}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <span className="text-neutral-400">vs</span>
          <div className="flex items-center space-x-2">
            <Select value={version2} onValueChange={(value) => updateVersion('v2', value)}>
              <SelectTrigger className="w-32">
                <SelectValue placeholder="Version 2" />
              </SelectTrigger>
              <SelectContent>
                {allIterations.map((iteration) => (
                  <SelectItem key={iteration.version} value={iteration.version}>
                    {iteration.version}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Comparison Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Version 1 */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <GitBranch className="h-4 w-4" />
                  <span>{iteration1.version}: {iteration1.title}</span>
                </CardTitle>
                <CardDescription>{iteration1.description}</CardDescription>
                <div className="flex items-center text-xs text-neutral-500">
                  <Calendar className="h-3 w-3 mr-1" />
                  {new Date(iteration1.createdAt).toLocaleDateString()}
                </div>
              </CardHeader>
            </Card>
            
            <div className="border border-neutral-200 rounded-lg overflow-hidden bg-white">
              <div className="p-2 bg-neutral-50 border-b border-neutral-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-neutral-600 font-medium">{iteration1.version}</span>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/prototype/${conceptId}/${iteration1.version}`}>
                      View Full
                    </Link>
                  </Button>
                </div>
              </div>
              <div className="p-4 min-h-[400px]">
                {(() => {
                  const Component = getPrototypeComponent(iteration1.version);
                  return Component ? (
                    <Suspense fallback={<div className="animate-pulse bg-neutral-100 h-full rounded" />}>
                      <div className="scale-75 origin-top-left w-[133%] h-[133%] overflow-hidden">
                        <Component />
                      </div>
                    </Suspense>
                  ) : (
                    <div className="flex items-center justify-center h-full text-neutral-500">
                      Component not available
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Version 2 */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <GitBranch className="h-4 w-4" />
                  <span>{iteration2.version}: {iteration2.title}</span>
                </CardTitle>
                <CardDescription>{iteration2.description}</CardDescription>
                <div className="flex items-center text-xs text-neutral-500">
                  <Calendar className="h-3 w-3 mr-1" />
                  {new Date(iteration2.createdAt).toLocaleDateString()}
                </div>
              </CardHeader>
            </Card>
            
            <div className="border border-neutral-200 rounded-lg overflow-hidden bg-white">
              <div className="p-2 bg-neutral-50 border-b border-neutral-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-neutral-600 font-medium">{iteration2.version}</span>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/prototype/${conceptId}/${iteration2.version}`}>
                      View Full
                    </Link>
                  </Button>
                </div>
              </div>
              <div className="p-4 min-h-[400px]">
                {(() => {
                  const Component = getPrototypeComponent(iteration2.version);
                  return Component ? (
                    <Suspense fallback={<div className="animate-pulse bg-neutral-100 h-full rounded" />}>
                      <div className="scale-75 origin-top-left w-[133%] h-[133%] overflow-hidden">
                        <Component />
                      </div>
                    </Suspense>
                  ) : (
                    <div className="flex items-center justify-center h-full text-neutral-500">
                      Component not available
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>

        {/* Help Text */}
        <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
          <p className="text-sm text-neutral-600 text-center">
            💡 The comparison shows both iterations scaled down to fit side-by-side. Click &quot;View Full&quot; to see each iteration at full size.
          </p>
        </div>
      </div>
    </PrototypeLayout>
  );
}