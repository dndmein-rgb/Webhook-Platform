interface StatCardProps {
  label: string;
  value: number | string;
  tone?: "neutral" | "ok" | "warn" | "danger";
}

const toneClass: Record<NonNullable<StatCardProps["tone"]>, string> = {
  neutral: "text-white",
  ok: "text-ok",
  warn: "text-amber-300",
  danger: "text-danger",
};

export default function StatCard({ label, value, tone = "neutral" }: StatCardProps) {
  return (
    <div className="rounded-xl border border-border bg-panel p-5">
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-2 text-3xl font-semibold ${toneClass[tone]}`}>{value}</div>
    </div>
  );
}