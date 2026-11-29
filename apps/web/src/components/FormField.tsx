import type { ReactNode } from "react";

/** Prefer the global `.ui-input` class; kept for existing imports. */
export const inputClass = "ui-input mt-1";

export default function FormField({
  label,
  children,
  hint,
  htmlFor,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  htmlFor?: string;
}) {
  return (
    <label className="block space-y-1.5" htmlFor={htmlFor}>
      <span className="block text-[13px] font-medium text-fg-secondary">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-faint">{hint}</span> : null}
    </label>
  );
}