const tones: Record<string, string> = {
  active: "bg-ok/15 text-ok ring-ok/30",
  succeeded: "bg-ok/15 text-ok ring-ok/30",
  pending: "bg-accent/15 text-accent ring-accent/30",
  in_flight: "bg-accent/15 text-accent ring-accent/30",
  half_open: "bg-amber-400/15 text-amber-300 ring-amber-400/30",
  paused: "bg-amber-400/15 text-amber-300 ring-amber-400/30",
  user_paused: "bg-amber-400/15 text-amber-300 ring-amber-400/30",
  dead: "bg-danger/15 text-danger ring-danger/30",
  disabled: "bg-danger/15 text-danger ring-danger/30",
};

const labels: Record<string, string> = {
  user_paused: "paused by you",
  in_flight: "in flight",
  half_open: "recovering",
};

export default function StatusBadge({ status }: { status: string }) {
  const tone = tones[status] ?? "bg-border text-muted ring-border";
  const label = labels[status] ?? status.replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone}`}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}