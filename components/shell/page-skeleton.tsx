import { Skeleton } from "@/components/ui/skeleton";

/** Shown the moment a link is pressed, while the next page is fetched: a heading and a list. */
function PageSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Loading</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-10 w-72 max-w-full" />
      </div>
      <Skeleton className="h-control-sm w-full max-w-md" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    </div>
  );
}

export { PageSkeleton };
