import { useState } from "react";
import { Button } from "./Button";

export interface SecretRevealProps {
  label: string;
  value: string;
  onDone: () => void;
}

export function SecretReveal({ label, value, onDone }: SecretRevealProps) {
  const [copied, setCopied] = useState<boolean>(false);

  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => {
      setCopied(false);
    }, 1500);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-warn">
        Copy this {label.toLowerCase()} now. For security it will never be shown again.
      </div>
      <div className="mono flex items-center gap-2 rounded-xl border border-border bg-black/40 p-3">
        <code className="min-w-0 flex-1 truncate text-fg">{value}</code>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            void copy();
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <Button className="w-full" onClick={onDone}>
        I've saved it
      </Button>
    </div>
  );
}
