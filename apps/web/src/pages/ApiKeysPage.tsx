
import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { ApiKeyScope } from "../api/types";
import ConfirmButton from "../components/ConfirmButton";
import ErrorBox from "../components/ErrorBox";
import FormField, { inputClass } from "../components/FormField";
import Modal from "../components/Modal";
import SecretOnce from "../components/SecretOnce";
import StatusBadge from "../components/StatusBadge";
import { useApiKeyMutations, useApiKeys } from "../hooks/useApiKeys.js";

const SCOPES: { value: ApiKeyScope; help: string }[] = [
  { value: "events:write", help: "Send events to this project" },
  { value: "endpoints:write", help: "Manage endpoints from automation" },
];

function errorText(err: unknown): string | null {
  if (!err) return null;

  return err instanceof ApiError
    ? err.message
    : "Something went wrong";
}

function keyState(k: {
  revokedAt: string | null;
  expiresAt: string | null;
}): string {
  if (k.revokedAt) return "revoked";

  if (k.expiresAt && new Date(k.expiresAt) <= new Date()) {
    return "expired";
  }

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
      current.includes(scope)
        ? current.filter((s) => s !== scope)
        : [...current, scope],
    );
  }

  async function onCreate(
    e: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    e.preventDefault();

    const created = await create.mutateAsync({
      name: name.trim(),
      scopes,
      // datetime-local has no timezone; convert to an ISO instant for the API.
      expiresAt: expiresAt
        ? new Date(expiresAt).toISOString()
        : null,
    });

    setCreating(false);
    setIssued(created.key);
  }

  function handleCreate(e: FormEvent<HTMLFormElement>): void {
    void onCreate(e).catch(() => {
      // Mutation error is exposed through create.error.
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">API keys</h1>
          <p className="text-sm text-muted">
            Keys authenticate server-to-server requests to this project.
          </p>
        </div>

        <button
          onClick={openCreate}
          className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white"
        >
          New API key
        </button>
      </div>

      <ErrorBox message={errorText(error) ?? errorText(revoke.error)} />

      {isLoading ? (
        <p className="text-muted">Loading keys…</p>
      ) : keys.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted">
          No API keys yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-panel">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Prefix</th>
                <th className="px-4 py-3 font-medium">Scopes</th>
                <th className="px-4 py-3 font-medium">Last used</th>
                <th className="px-4 py-3 font-medium">State</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {keys.map((k) => {
                const state = keyState(k);

                return (
                  <tr key={k.id}>
                    <td className="px-4 py-3 font-medium">
                      {k.name}
                    </td>

                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      whk_live_{k.prefix}_…
                    </td>

                    <td className="px-4 py-3 text-muted">
                      {k.scopes.join(", ")}
                    </td>

                    <td className="px-4 py-3 text-muted">
                      {k.lastUsedAt
                        ? new Date(k.lastUsedAt).toLocaleString()
                        : "never"}
                    </td>

                    <td className="px-4 py-3">
                      <StatusBadge
                        status={state === "active" ? "active" : "disabled"}
                      />
                    </td>

                    <td className="px-4 py-3 text-right">
                      {state === "active" && (
                        <ConfirmButton
                          label="Revoke"
                          confirmLabel="Revoke key"
                          disabled={revoke.isPending}
                          onConfirm={() => {
                            revoke.mutate(k.id);
                          }}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={creating}
        title="New API key"
        onClose={() => {
          setCreating(false);
        }}
      >
        <form onSubmit={handleCreate} className="space-y-4">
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
              className={inputClass}
            />
          </FormField>

          <fieldset className="space-y-2">
            <legend className="text-sm text-muted">Scopes</legend>

            {SCOPES.map((s) => (
              <label
                key={s.value}
                className="flex items-start gap-3 text-sm"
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
                  <span className="font-mono">{s.value}</span>
                  <span className="block text-xs text-muted">
                    {s.help}
                  </span>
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
              className={inputClass}
            />
          </FormField>

          <button
            type="submit"
            disabled={
              create.isPending ||
              name.trim().length === 0 ||
              scopes.length === 0
            }
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {create.isPending ? "Creating…" : "Create key"}
          </button>
        </form>
      </Modal>

      <Modal
        open={issued !== null}
        title="API key created"
        onClose={() => {
          setIssued(null);
        }}
      >
        {issued && (
          <SecretOnce label="API key" value={issued} />
        )}

        <button
          onClick={() => {
            setIssued(null);
          }}
          className="mt-4 w-full rounded-md border border-border px-3 py-2 text-sm hover:bg-border/50"
        >
          I have saved it
        </button>
      </Modal>
    </div>
  );
}
