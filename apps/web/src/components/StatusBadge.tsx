const tones: Record<string, string> = {
  active: "bg-ok/15 text-ok",
  succeeded: "bg-ok/15 text-ok",
  pending: "bg-accent/15 text-accent",
  in_flight: "bg-accent/15 text-accent",
  half_open: "bg-amber-400/15 text-amber-300",
  paused: "bg-amber-400/15 text-amber-300",
  user_paused: "bg-amber-400/15 text-amber-300",
  dead: "bg-danger/15 text-danger",
  disabled: "bg-danger/15 text-danger",
};

export default function StatusBadge({ status }: { status: string }) {
  const tone = tones[status] ?? "bg-border text-muted";
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      {status.replace("_", " ")}
    </span>
  );
}