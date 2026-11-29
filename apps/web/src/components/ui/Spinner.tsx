export interface SpinnerProps {
  label?: string;
  className?: string;
}

export function Spinner({ label = "Loading", className = "h-5 w-5" }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 text-sm text-muted"
    >
      <span
        aria-hidden
        className={`${className} animate-spin rounded-full border-2 border-accent/30 border-t-accent`}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Centered block for a whole page or section while its first load runs. */
export function PageLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Spinner label={label} className="h-7 w-7" />
    </div>
  );
}
