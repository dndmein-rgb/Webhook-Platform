
import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Endpoint } from "../api/types";
import ConfirmButton from "../components/ConfirmButton";
import ErrorBox from "../components/ErrorBox";
import FormField, { inputClass } from "../components/FormField";
import Modal from "../components/Modal";
import SecretOnce from "../components/SecretOnce";
import StatusBadge from "../components/StatusBadge";
import { useEndpointMutations, useEndpoints } from "../hooks/useEndpoints";

function errorText(err: unknown): string | null {
  if (!err) return null;

  return err instanceof ApiError
    ? err.message
    : "Something went wrong";
}

type Secret = {
  label: string;
  value: string;
  title: string;
} | null;

export default function EndpointsPage() {
  const { projectId = "" } = useParams();
  const { data, isLoading, error } = useEndpoints(projectId);
  const { create, pause, resume, rotate, remove } =
    useEndpointMutations(projectId);

  const [creating, setCreating] = useState(false);
  const [url, setUrl] = useState("");
  const [eventTypes, setEventTypes] = useState("*");
  const [timeoutMs, setTimeoutMs] = useState(10_000);
  const [rateLimit, setRateLimit] = useState("");
  const [secret, setSecret] = useState<Secret>(null);

  const endpoints = data?.data ?? [];

  const actionError = errorText(
    pause.error ?? resume.error ?? rotate.error ?? remove.error,
  );

  function openCreate(): void {
    setUrl("");
    setEventTypes("*");
    setTimeoutMs(10_000);
    setRateLimit("");
    create.reset();
    setCreating(true);
  }

  async function onCreate(
    e: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    e.preventDefault();

    const created = await create.mutateAsync({
      url: url.trim(),
      eventTypes: eventTypes
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      timeoutMs,
      rateLimitPerMin: rateLimit ? Number(rateLimit) : null,
    });

    setCreating(false);

    setSecret({
      title: "Endpoint created",
      label: "signing secret",
      value: created.signingSecret,
    });
  }

  function handleCreate(e: FormEvent<HTMLFormElement>): void {
    void onCreate(e).catch(() => {
      // Mutation error is exposed through create.error.
    });
  }

  async function onRotate(ep: Endpoint): Promise<void> {
    const result = await rotate.mutateAsync(ep.id);

    setSecret({
      title: "Secret rotated",
      label: "signing secret",
      value: result.signingSecret,
    });
  }

  function handleRotate(ep: Endpoint): void {
    void onRotate(ep).catch(() => {
      // Mutation error is exposed through rotate.error.
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Endpoints</h1>
          <p className="text-sm text-muted">
            Receivers that get signed webhook deliveries.
          </p>
        </div>

        <button
          onClick={openCreate}
          className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white"
        >
          New endpoint
        </button>
      </div>

      <ErrorBox message={errorText(error)} />
      <ErrorBox message={actionError} />

      {isLoading ? (
        <p className="text-muted">Loading endpoints…</p>
      ) : endpoints.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted">
          No endpoints yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-panel">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">URL</th>
                <th className="px-4 py-3 font-medium">Events</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {endpoints.map((ep) => {
                const paused = ep.status === "user_paused";

                return (
                  <tr key={ep.id}>
                    <td className="max-w-xs px-4 py-3">
                      <div className="truncate font-mono text-xs">
                        {ep.url}
                      </div>
                      <div className="mt-0.5 text-xs text-muted">
                        timeout {ep.timeoutMs} ms
                      </div>
                    </td>

                    <td className="px-4 py-3 text-muted">
                      {ep.eventTypes.join(", ")}
                    </td>

                    <td className="px-4 py-3">
                      <StatusBadge status={ep.status} />
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {paused ? (
                          <button
                            onClick={() => {
                              pause.mutate(ep.id);
                            }}
                            disabled={pause.isPending}
                            className="rounded-md px-3 py-1.5 text-sm hover:bg-border/50"
                          >
                            Resume
                          </button>
                        ) : ep.status === "active" ? (
                          <button
                            onClick={() => {
                              pause.mutate(ep.id);
                            }}
                            disabled={pause.isPending}
                            className="rounded-md px-3 py-1.5 text-sm hover:bg-border/50"
                          >
                            Pause
                          </button>
                        ) : null}

                        {paused && (
                          <button
                            onClick={() => {
                              resume.mutate(ep.id);
                            }}
                            disabled={resume.isPending}
                            className="rounded-md px-3 py-1.5 text-sm hover:bg-border/50"
                          >
                            Resume
                          </button>
                        )}

                        <button
                          onClick={() => {
                            handleRotate(ep);
                          }}
                          disabled={rotate.isPending}
                          className="rounded-md px-3 py-1.5 text-sm hover:bg-border/50"
                        >
                          Rotate secret
                        </button>

                        <ConfirmButton
                          label="Delete"
                          confirmLabel="Delete forever"
                          disabled={remove.isPending}
                          onConfirm={() => {
                            remove.mutate(ep.id);
                          }}
                        />
                      </div>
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
        title="New endpoint"
        onClose={() => {
          setCreating(false);
        }}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <ErrorBox message={errorText(create.error)} />

          <FormField label="URL (https only)">
            <input
              required
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
              }}
              placeholder="https://example.com/webhooks"
              className={inputClass}
            />
          </FormField>

          <FormField label="Event types (comma separated, * for all)">
            <input
              required
              value={eventTypes}
              onChange={(e) => {
                setEventTypes(e.target.value);
              }}
              className={inputClass}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Timeout (ms)">
              <input
                type="number"
                min={1000}
                max={30000}
                value={timeoutMs}
                onChange={(e) => {
                  setTimeoutMs(Number(e.target.value));
                }}
                className={inputClass}
              />
            </FormField>

            <FormField label="Rate limit / min (optional)">
              <input
                type="number"
                min={1}
                max={100000}
                value={rateLimit}
                onChange={(e) => {
                  setRateLimit(e.target.value);
                }}
                className={inputClass}
              />
            </FormField>
          </div>

          <button
            type="submit"
            disabled={create.isPending}
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {create.isPending ? "Creating…" : "Create endpoint"}
          </button>
        </form>
      </Modal>

      <Modal
        open={secret !== null}
        title={secret?.title ?? ""}
        onClose={() => {
          setSecret(null);
        }}
      >
        {secret && (
          <SecretOnce label={secret.label} value={secret.value} />
        )}

        <button
          onClick={() => {
            setSecret(null);
          }}
          className="mt-4 w-full rounded-md border border-border px-3 py-2 text-sm hover:bg-border/50"
        >
          I have saved it
        </button>
      </Modal>
    </div>
  );
}
