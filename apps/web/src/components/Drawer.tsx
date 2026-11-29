import { useEffect, type ReactNode } from "react";
import { Icons } from "./Icons";

export default function Drawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px]" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal
        aria-label={title}
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-panel shadow-lg"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="truncate text-[15px] font-semibold tracking-tight text-fg">{title}</h2>
          <button type="button" onClick={onClose} className="ui-btn-ghost -mr-1 p-1.5" aria-label="Close">
            <Icons.x size={16} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </aside>
    </div>
  );
}