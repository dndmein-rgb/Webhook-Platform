export default function JsonView({ value }: { value: unknown }) {
  return (
    <pre className="ui-mono max-h-96 overflow-auto rounded-md border border-border bg-bg p-3.5 text-[12px] leading-relaxed text-fg-secondary">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}