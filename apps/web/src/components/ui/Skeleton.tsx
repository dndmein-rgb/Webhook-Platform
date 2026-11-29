export interface SkeletonProps {
  className?: string;
}

/** Base shimmer block. Compose these to match the real layout. */
export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={`skeleton-block relative overflow-hidden rounded-xl bg-white/5 ${className}`}
    />
  );
}

/** A row shaped like a list item with a title, a meta line and an action. */
export function SkeletonRow() {
  return (
    <div className="glass flex items-center justify-between gap-4 p-5">
      <div className="min-w-0 flex-1 space-y-2.5">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <Skeleton className="h-8 w-20" />
    </div>
  );
}

/** A card shaped like a project tile. */
export function SkeletonCard({ className = "" }: SkeletonProps) {
  return (
    <div className={`glass space-y-4 p-5 ${className}`}>
      <Skeleton className="h-10 w-10" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-3 w-1/2" />
    </div>
  );
}

/** A table with a header row and N body rows. */
export function SkeletonTable({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="glass overflow-hidden">
      <div className="flex gap-6 border-b border-border px-5 py-3">
        {Array.from({ length: cols }, (_, i) => (
          <Skeleton key={i} className="h-3 w-20" />
        ))}
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="flex gap-6 px-5 py-4">
            {Array.from({ length: cols }, (_, c) => (
              <Skeleton key={c} className={`h-3.5 ${c === 0 ? "w-24" : "w-32"}`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
