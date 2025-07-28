import { Card, CardContent, CardHeader } from "./ui/card";
import { Skeleton } from "./ui/skeleton";

interface PrototypeCardSkeletonProps {
  count?: number;
}

function SinglePrototypeCardSkeleton() {
  return (
    <Card className="border-neutral-200/60">
      <CardHeader className="pb-3">
        {/* Thumbnail skeleton */}
        <Skeleton className="aspect-video w-full rounded-md mb-3" />
        
        <div className="space-y-2">
          {/* Title skeleton */}
          <Skeleton className="h-5 w-3/4" />
          {/* Description skeleton - two lines */}
          <div className="space-y-1">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="pt-0">
        {/* Tags skeleton */}
        <div className="flex gap-1 mb-4">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-12 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        
        <div className="flex items-center justify-between">
          {/* Left side info skeleton */}
          <div className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-18" />
          </div>
          
          {/* Button skeleton */}
          <Skeleton className="h-8 w-16 rounded-md" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function PrototypeCardSkeleton({ count = 3 }: PrototypeCardSkeletonProps) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <SinglePrototypeCardSkeleton key={index} />
      ))}
    </>
  );
}