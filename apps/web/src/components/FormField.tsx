import type { ReactNode } from "react";

export const inputClass =
  "mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 outline-none focus:border-accent";

export default function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      {children}
    </label>
  );
}