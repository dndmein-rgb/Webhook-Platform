import type { Tone } from "./types";

export interface BadgeProps {
  tone?: Tone;
  children: string;
  dot?: boolean;
}

const TONE: Record<Tone, string> = {
  neutral: "bg-surface-strong text-fg-secondary ring-border",
  accent: "bg-accent/15 text-accent ring-accent/30",
  ok: "bg-ok/15 text-ok ring-ok/30",
  warn: "bg-warn/15 text-warn ring-warn/30",
  danger: "bg-danger/15 text-danger ring-danger/30",
};

const DOT: Record<Tone, string> = {
  neutral: "bg-fg-secondary",
  accent: "bg-accent",
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-danger",
};

export function Badge({ tone = "neutral", children, dot = true }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${TONE[tone]}`}
    >
      {dot ? <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOT[tone]}`} /> : null}
      {children}
    </span>
  );
}
