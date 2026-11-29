import { useState } from "react";
import { Icons } from "./Icons";

export default function SecretOnce({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy(): Promise<void> {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => {setCopied(false)}, 1500);
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">
        Copy this {label.toLowerCase()} now. It will not be shown again.
      </p>
      <div className="flex items-stretch gap-2">
        <code className="ui-mono min-w-0 flex-1 overflow-x-auto rounded-md border border-border bg-bg px-3 py-2 text-[12px] text-fg">
          {value}
        </code>
        <button type="button" onClick={() => void copy()} className="ui-btn-secondary shrink-0 px-3">
          <Icons.copy size={14} />
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}