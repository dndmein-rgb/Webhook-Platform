import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  body?: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, body, action, icon }: EmptyStateProps) {
  return (
    <div className="glass flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-accent/20 to-violet/20 text-2xl ring-1 ring-inset ring-white/10">
        {icon ?? "✦"}
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {body ? (
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-fg-secondary">{body}</p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
