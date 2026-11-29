import type { ReactNode } from "react";
import type { Tone } from "./types";

export interface StatProps {
  label: string;
  value: number | string;
  hint?: ReactNode;
  tone?: Tone;
}

const VALUE_TONE: Record<Tone, string> = {
  neutral: "text-fg",
  accent: "text-accent",
  ok: "text-ok",
  warn: "text-warn",
  danger: "text-danger",
};

export function Stat({ label, value, hint, tone = "neutral" }: StatProps) {
  return (
    <div className="glass p-5">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-2 text-3xl font-semibold tabular-nums tracking-tight ${VALUE_TONE[tone]}`}>
        {value}
      </p>
      {hint ? <div className="mt-1.5 text-xs text-muted">{hint}</div> : null}
    </div>
  );
}
