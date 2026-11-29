import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { ApiKeyScope } from "../api/types";
import ConfirmButton from "../components/ConfirmButton";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import FormField from "../components/FormField";
import { Icons } from "../components/Icons";
import Modal from "../components/Modal";
import SecretOnce from "../components/SecretOnce";
import StatusBadge from "../components/StatusBadge";
import { useApiKeyMutations, useApiKeys } from "../hooks/useApiKeys";

const SCOPES: { value: ApiKeyScope; help: string }[] = [
  { value: "events:write", help: "Send events to this project" },
  { value: "endpoints:write", help: "Manage endpoints from automation" },
];

function errorText(err: unknown): string | null {
  if (!err) return null;
  return err instanceof ApiError ? err.message : "Something went wrong";
}

function keyState(k: { revokedAt: string | null; expiresAt: string | null }): string {
  if (k.revokedAt) return "revoked";
  if (k.expiresAt && new Date(k.expiresAt) <= new Date()) return "expired";
  return "active";
}

export default function ApiKeysPage() {
  const { projectId = "" } = useParams();
  const { data: keys = [], isLoading, error } = useApiKeys(projectId);
  const { create, revoke } = useApiKeyMutations(projectId);

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<ApiKeyScope[]>(["events:write"]);
  const [expiresAt, setExpiresAt] = useState("");
  const [issued, setIssued] = useState<string | null>(null);

  function openCreate(): void {
    setName("");
    setScopes(["events:write"]);
    setExpiresAt("");
    create.reset();
    setCreating(true);
  }

  function toggleScope(scope: ApiKeyScope): void {
    setScopes((current) =>
      current.includes(scope) ? current.filter((s) => s !== scope) : [...current, scope],
    );
  }

  async function onCreate(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const created = await create.mutateAsync({
      name: name.trim(),
      scopes,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
    });
    setCreating(false);
    setIssued(created.key);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="ui-page-title">API keys</h1>
          <p className="ui-page-desc">Authenticate event ingest and automation against this project.</p>
        </div>
        <button type="button" onClick={openCreate} className="ui-btn-primary">
          <Icons.plus size={14} />
          Create key
        </button>
      </header>

      <ErrorBox message={errorText(error)} />

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="ui-skeleton h-14" />
          ))}
        </div>
      ) : keys.length === 0 ? (
        <EmptyState
          title="No API keys"
          body="Create a key to send events from your services."
          icon={<Icons.key size={20} />}
          action={
            <button type="button" onClick={openCreate} className="ui-btn-primary">
              <Icons.plus size={14} />
              Create key
            </button>
          }
        />
      ) : (
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Prefix</th>
                <th>Scopes</th>
                <th>Status</th>
                <th>Last used</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => {
                const state = keyState(k);
                return (
                  <tr key={k.id}>
                    <td className="font-medium text-fg">{k.name}</td>
                    <td className="ui-mono text-xs text-muted">{k.prefix}…</td>
                    <td className="ui-mono text-[11px] text-fg-secondary">
                      {k.scopes.join(", ")}
                    </td>
                    <td>
                      <StatusBadge status={state === "active" ? "active" : state === "expired" ? "paused" : "disabled"} />
                    </td>
                    <td className="text-muted">
                      {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : "Never"}
                    </td>
                    <td className="text-right">
                      {state === "active" ? (
                        <ConfirmButton
                          label="Revoke"
                          confirmLabel="Revoke key"
                          disabled={revoke.isPending}
                          onConfirm={() => {
                            revoke.mutate(k.id);
                          }}
                        />
                      ) : (
                        <span className="text-xs text-faint">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={creating} title="Create API key" onClose={() => {setCreating(false)}}>
        <form
          onSubmit={(e) => {
            void onCreate(e).catch(() => undefined);
          }}
          className="space-y-4"
        >
          <ErrorBox message={errorText(create.error)} />
          <FormField label="Name">
            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              placeholder="orders-service"
              className="ui-input"
            />
          </FormField>
          <fieldset className="space-y-2">
            <legend className="text-[13px] font-medium text-fg-secondary">Scopes</legend>
            {SCOPES.map((s) => (
              <label key={s.value} className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={scopes.includes(s.value)}
                  onChange={() => {
                    toggleScope(s.value);
                  }}
                  className="mt-1 accent-[var(--color-accent)]"
                />
                <span>
                  <span className="ui-mono text-xs">{s.value}</span>
                  <span className="block text-xs text-muted">{s.help}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <FormField label="Expires (optional)">
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => {
                setExpiresAt(e.target.value);
              }}
              className="ui-input"
            />
          </FormField>
          <button
            type="submit"
            disabled={create.isPending || name.trim().length === 0 || scopes.length === 0}
            className="ui-btn-primary w-full"
          >
            {create.isPending ? "Creating…" : "Create key"}
          </button>
        </form>
      </Modal>

      <Modal open={issued !== null} title="API key created" onClose={() => {setIssued(null)}}>
        {issued ? <SecretOnce label="API key" value={issued} /> : null}
        <button type="button" onClick={() => {setIssued(null)}} className="ui-btn-secondary mt-4 w-full">
          I have saved it
        </button>
      </Modal>
    </div>
  );
}