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
    <div role="tablist" className="flex gap-0.5 border-b border-border">
      {items.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {onChange(t.id)}}
            className={[
              "relative -mb-px flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium transition-colors",
              active
                ? "border-b-2 border-accent text-fg"
                : "border-b-2 border-transparent text-muted hover:text-fg",
            ].join(" ")}
          >
            {t.label}
            {t.badge}
          </button>
        );
      })}
    </div>
  );
}