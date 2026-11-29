import { Icons } from "./Icons";

export default function ErrorBox({ message }: { message: string | null | undefined }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-md border border-danger/25 bg-danger-muted px-3 py-2.5 text-sm text-danger"
    >
      <Icons.alert size={16} className="mt-0.5 shrink-0" />
      <span className="leading-snug">{message}</span>
    </div>
  );
}