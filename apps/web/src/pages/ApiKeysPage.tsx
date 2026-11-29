import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { ApiKeyScope } from "../api/types";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { FormField } from "../components/ui/FormField";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { SecretReveal } from "../components/ui/SecretReveal";
import { SkeletonRow } from "../components/ui/Skeleton";
import { useApiKeyMutations, useApiKeys } from "../hooks/useApiKeys";
import { timeAgo } from "../lib/format";

const SCOPES: { value: ApiKeyScope; help: string }[] = [
  { value: "events:write", help: "Send events to this project" },
  { value: "endpoints:write", help: "Manage endpoints from automation" },
];

function messageOf(err: unknown): string | null {
  if (!err) return null;
  return err instanceof ApiError ? err.message : "Something went wrong. Try again.";
}

export default function ApiKeysPage() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const { data: keys = [], isLoading, error } = useApiKeys(projectId);
  const { create, revoke } = useApiKeyMutations(projectId);

  const [open, setOpen] = useState<boolean>(false);
  const [name, setName] = useState<string>("");
  const [scopes, setScopes] = useState<ApiKeyScope[]>(["events:write"]);
  const [issued, setIssued] = useState<string | null>(null);

  const toggleScope = (scope: ApiKeyScope): void => {
    setScopes((cur) => (cur.includes(scope) ? cur.filter((s) => s !== scope) : [...cur, scope]));
  };

  const onCreate = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const created = await create.mutateAsync({ name: name.trim(), scopes, expiresAt: null });
    setOpen(false);
    setName("");
    setScopes(["events:write"]);
    setIssued(created.key);
  };

  return (
    <>
      <PageHeader
        title="API keys"
        description="Keys authenticate your backend when it sends events. Each key is scoped to this project."
        actions={
          <Button
            onClick={() => {
              create.reset();
              setOpen(true);
            }}
          >
            + Create key
          </Button>
        }
      />

      <ErrorBanner message={messageOf(error) ?? messageOf(revoke.error)} />

      {isLoading ? (
        <div className="space-y-3">
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : keys.length === 0 ? (
        <EmptyState
          icon="🔑"
          title="No API keys"
          body="Create a key, then store it in your backend's environment as WEBHOOK_API_KEY."
          action={
            <Button
              onClick={() => {
                setOpen(true);
              }}
            >
              Create your first key
            </Button>
          }
        />
      ) : (
        <div className="glass overflow-hidden">
          <ul className="divide-y divide-border">
            {keys.map((k) => {
              const revoked = k.revokedAt !== null;
              return (
                <li
                  key={k.id}
                  className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{k.name}</p>
                      <Badge tone={revoked ? "danger" : "ok"}>
                        {revoked ? "Revoked" : "Active"}
                      </Badge>
                    </div>
                    <p className="mono text-xs text-muted">{k.prefix}…</p>
                    <p className="text-xs text-muted">
                      {k.scopes.join(" · ")} · last used {timeAgo(k.lastUsedAt)}
                    </p>
                  </div>
                  {!revoked ? (
                    <Button
                      variant="danger"
                      size="sm"
                      loading={revoke.isPending}
                      onClick={() => {
                        revoke.mutate(k.id);
                      }}
                    >
                      Revoke
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <Modal
        open={open}
        title="Create API key"
        onClose={() => {
          setOpen(false);
        }}
      >
        <form
          onSubmit={(e) => {
            void onCreate(e).catch(() => undefined);
          }}
          className="space-y-5"
        >
          <ErrorBanner message={messageOf(create.error)} />
          <FormField label="Name">
            <Input
              required
              maxLength={100}
              autoFocus
              value={name}
              placeholder="checkout-backend"
              onChange={(e) => {
                setName(e.target.value);
              }}
            />
          </FormField>
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium text-fg-secondary">Scopes</legend>
            {SCOPES.map((s) => (
              <label
                key={s.value}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-black/20 p-3.5 transition hover:border-border-strong"
              >
                <input
                  type="checkbox"
                  checked={scopes.includes(s.value)}
                  onChange={() => {
                    toggleScope(s.value);
                  }}
                  className="mt-1 accent-accent"
                />
                <span>
                  <span className="mono block text-xs text-fg">{s.value}</span>
                  <span className="text-xs text-muted">{s.help}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <Button
            type="submit"
            className="w-full"
            loading={create.isPending}
            disabled={name.trim().length === 0 || scopes.length === 0}
          >
            Create key
          </Button>
        </form>
      </Modal>

      <Modal
        open={issued !== null}
        title="Your new API key"
        onClose={() => {
          setIssued(null);
        }}
      >
        {issued ? (
          <SecretReveal
            label="API key"
            value={issued}
            onDone={() => {
              setIssued(null);
            }}
          />
        ) : null}
      </Modal>
    </>
  );
}
