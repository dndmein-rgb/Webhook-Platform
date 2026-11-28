import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Project } from "../api/types";
import ConfirmButton from "../components/ConfirmButton";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import FormField, { inputClass } from "../components/FormField";
import Modal from "../components/Modal";
import { useProjectMutations, useProjects } from "../hooks/useProjects";

function errorText(err: unknown): string | null {
  if (!err) return null;
  return err instanceof ApiError ? err.message : "Something went wrong";
}

export default function ProjectsPage() {
  const navigate = useNavigate();
  const { data, isLoading, error } = useProjects();
  const { create, rename, remove } = useProjectMutations();

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState("");

  const projects = data?.data ?? [];
  const mutationError = errorText(create.error ?? rename.error ?? remove.error);

  function openCreate(): void {
    setName("");
    create.reset();
    setCreating(true);
  }

  function openRename(project: Project): void {
    setName(project.name);
    rename.reset();
    setEditing(project);
  }

  async function onCreate(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const project = await create.mutateAsync(name.trim());
    setCreating(false);
    // New projects go straight to Connect: the fastest path to a first delivery.
    navigate(`/projects/${project.id}/connect`);
  }

  async function onRename(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (!editing) return;
    await rename.mutateAsync({ id: editing.id, name: name.trim() });
    setEditing(null);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-muted">
            A project groups the events, endpoints and keys for one application.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90"
        >
          New project
        </button>
      </header>

      <ErrorBox message={errorText(error) ?? mutationError} />

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-panel" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          title="Create your first project"
          body="Projects hold the keys and endpoints for one app. You will be guided through connecting it."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90"
            >
              New project
            </button>
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-panel">
          {projects.map((project) => (
            <li key={project.id} className="flex items-center justify-between gap-4 px-5 py-4">
              <Link to={`/projects/${project.id}`} className="min-w-0 flex-1">
                <div className="truncate font-medium hover:text-accent">{project.name}</div>
                <div className="mt-0.5 font-mono text-xs text-muted">{project.id}</div>
              </Link>
              <div className="flex shrink-0 items-center gap-1">
                <Link
                  to={`/projects/${project.id}/connect`}
                  className="rounded-md px-3 py-1.5 text-sm text-accent hover:bg-accent/10"
                >
                  Connect
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    openRename(project);
                  }}
                  className="rounded-md px-3 py-1.5 text-sm text-muted hover:bg-border/40 hover:text-white"
                >
                  Rename
                </button>
                <ConfirmButton
                  label="Delete"
                  confirmLabel="Delete forever"
                  disabled={remove.isPending}
                  onConfirm={() => {
                    remove.mutate(project.id);
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={creating}
        title="New project"
        onClose={() => {
          setCreating(false);
        }}
      >
        <form onSubmit={(e) => void onCreate(e).catch(() => undefined)} className="space-y-4">
          <ErrorBox message={errorText(create.error)} />
          <FormField label="Name">
            <input
              required
              maxLength={100}
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              placeholder="demo-shop"
              className={inputClass}
            />
          </FormField>
          <button
            type="submit"
            disabled={create.isPending || name.trim().length === 0}
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            {create.isPending ? "Creating…" : "Create project"}
          </button>
        </form>
      </Modal>

      <Modal
        open={editing !== null}
        title="Rename project"
        onClose={() => {
          setEditing(null);
        }}
      >
        <form onSubmit={(e) => void onRename(e).catch(() => undefined)} className="space-y-4">
          <ErrorBox message={errorText(rename.error)} />
          <FormField label="Name">
            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              className={inputClass}
            />
          </FormField>
          <button
            type="submit"
            disabled={rename.isPending || name.trim().length === 0}
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            {rename.isPending ? "Saving…" : "Save"}
          </button>
        </form>
      </Modal>
    </div>
  );
}