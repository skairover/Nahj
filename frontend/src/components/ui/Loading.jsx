import { LoaderCircle } from "lucide-react";
import { cx } from "./cx";

export function Spinner({ size = 18, className, label = "Loading" }) {
  return (
    <LoaderCircle
      size={size}
      role="status"
      aria-label={label}
      className={cx("animate-spin text-brand", className)}
    />
  );
}

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cx("animate-pulse rounded-md bg-raised", className)} />;
}

/** Placeholder rows that match the shape of catalogue / list entries. */
export function SkeletonRows({ count = 5 }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-start gap-4 py-5">
          <Skeleton className="mt-1 h-9 w-9 shrink-0" />
          <div className="flex-1 space-y-2.5">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
