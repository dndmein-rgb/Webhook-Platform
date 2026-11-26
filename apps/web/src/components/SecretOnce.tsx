import { useState } from "react";

/** Shows a secret that the server will never return again. */
export default function SecretOnce({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
  }

  return (
    <div className="space-y-2">
      <div className="rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
        Copy this {label} now. It will not be shown again.
      </div>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-bg px-3 py-2 font-mono text-xs">
          {value}
        </code>
        <button
          type="button"
          onClick={() => {
            void copy();
          }}
          className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/50"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}