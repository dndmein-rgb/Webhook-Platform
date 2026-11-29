import { useEffect, type ReactNode } from "react";
import { Icons } from "./Icons";

export default function Modal({
  open,
  title,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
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
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal
        aria-labelledby="modal-title"
        className={[
          "relative z-10 w-full border border-border bg-panel shadow-lg",
          "max-h-[90vh] overflow-y-auto",
          "rounded-t-xl sm:rounded-xl",
          wide ? "sm:max-w-xl" : "sm:max-w-md",
        ].join(" ")}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-panel px-5 py-3.5">
          <h2 id="modal-title" className="text-[15px] font-semibold tracking-tight text-fg">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn-ghost -mr-1 p-1.5"
            aria-label="Close"
          >
            <Icons.x size={16} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}