
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Project } from "../api/types";
import ConfirmButton from "../components/ConfirmButton";
import ErrorBox from "../components/ErrorBox";
import Modal from "../components/Modal";
import { useProjectMutations, useProjects } from "../hooks/useProjects";

function errorText(err: unknown): string | null {
  if (!err) return null;

  return err instanceof ApiError
    ? err.message
    : "Something went wrong";
}

export default function ProjectsPage() {
  const { data, isLoading, error } = useProjects();
  const { create, rename, remove } = useProjectMutations();

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState("");

  const projects = data?.data ?? [];
  const mutationError = errorText(
    create.error ?? rename.error ?? remove.error,
  );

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

  async function onCreate(
    e: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    e.preventDefault();

    await create.mutateAsync(name.trim());
    setCreating(false);
  }

  async function onRename(
    e: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    e.preventDefault();

    if (!editing) return;

    await rename.mutateAsync({
      id: editing.id,
      name: name.trim(),
    });

    setEditing(null);
  }

  // Synchronous handlers for React's void-returning event callbacks.
  function handleCreate(e: FormEvent<HTMLFormElement>): void {
    void onCreate(e).catch(() => {
      // Mutation errors are exposed through create.error.
    });
  }

  function handleRename(e: FormEvent<HTMLFormElement>): void {
    void onRename(e).catch(() => {
      // Mutation errors are exposed through rename.error.
    });
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Projects</h1>

        <button
          onClick={openCreate}
          className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white"
        >
          New project
        </button>
      </div>

      <ErrorBox message={errorText(error)} />

      <div className="mt-4">
        <ErrorBox message={mutationError} />
      </div>

      {isLoading ? (
        <p className="mt-6 text-muted">Loading projects…</p>
      ) : projects.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-border p-10 text-center text-muted">
          No projects yet. Create one to start receiving events.
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-border overflow-hidden rounded-xl border border-border bg-panel">
          {projects.map((project) => (
            <li
              key={project.id}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <Link
                to={`/projects/${project.id}`}
                className="min-w-0 flex-1"
              >
                <div className="truncate font-medium hover:text-accent">
                  {project.name}
                </div>

                <div className="mt-0.5 font-mono text-xs text-muted">
                  {project.id}
                </div>
              </Link>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => {
                    openRename(project);
                  }}
                  className="rounded-md px-3 py-1.5 text-sm text-muted hover:bg-border/50 hover:text-white"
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
        <form onSubmit={handleCreate} className="space-y-4">
          <ErrorBox message={errorText(create.error)} />

          <label className="block text-sm">
            <span className="text-muted">Name</span>

            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 outline-none focus:border-accent"
            />
          </label>

          <button
            type="submit"
            disabled={create.isPending || name.trim().length === 0}
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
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
        <form onSubmit={handleRename} className="space-y-4">
          <ErrorBox message={errorText(rename.error)} />

          <label className="block text-sm">
            <span className="text-muted">Name</span>

            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 outline-none focus:border-accent"
            />
          </label>

          <button
            type="submit"
            disabled={rename.isPending || name.trim().length === 0}
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {rename.isPending ? "Saving…" : "Save"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
