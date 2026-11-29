const tones: Record<string, string> = {
  active: "bg-ok-muted text-ok ring-ok/25",
  succeeded: "bg-ok-muted text-ok ring-ok/25",
  pending: "bg-accent-muted text-accent ring-accent/25",
  in_flight: "bg-info-muted text-info ring-info/25",
  half_open: "bg-warn-muted text-warn ring-warn/25",
  paused: "bg-warn-muted text-warn ring-warn/25",
  user_paused: "bg-warn-muted text-warn ring-warn/25",
  dead: "bg-danger-muted text-danger ring-danger/25",
  disabled: "bg-danger-muted text-danger ring-danger/25",
};

const labels: Record<string, string> = {
  user_paused: "paused by you",
  in_flight: "in flight",
  half_open: "recovering",
};

export default function StatusBadge({ status }: { status: string }) {
  const tone = tones[status] ?? "bg-surface text-muted ring-border";
  const label = labels[status] ?? status.replace(/_/g, " ");

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${tone}`}
    >
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-90" />
      {label}
    </span>
  );
}