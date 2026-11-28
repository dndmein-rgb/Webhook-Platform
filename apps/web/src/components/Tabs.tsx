import type { ReactNode } from "react";

export default function Tabs({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: string; badge?: ReactNode }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-border">
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          onClick={() => {
            onChange(t.id);
          }}
          className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm transition ${
            t.id === value
              ? "border-accent text-white"
              : "border-transparent text-muted hover:text-white"
          }`}
        >
          {t.label}
          {t.badge}
        </button>
      ))}
    </div>
  );
}