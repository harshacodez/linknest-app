import React from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const LinkCardSkeleton: React.FC = () => {
  return (
    <Card className="overflow-hidden">
      <div className="p-4">
        {/* Title skeleton */}
        <Skeleton className="h-6 w-3/4 mb-2" />

        {/* URL skeleton */}
        <Skeleton className="h-4 w-1/2 mb-4" />

        {/* Description skeleton */}
        <Skeleton className="h-4 w-full mb-2" />
        <Skeleton className="h-4 w-full mb-2" />
        <Skeleton className="h-4 w-2/3" />

        {/* Actions skeleton */}
        <div className="flex justify-between mt-6">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="flex space-x-2">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
        </div>
      </div>
    </Card>
  );
};
