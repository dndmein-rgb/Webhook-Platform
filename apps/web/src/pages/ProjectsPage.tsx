import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Project } from "../api/types";
import ConfirmButton from "../components/ConfirmButton";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import FormField from "../components/FormField";
import { Icons } from "../components/Icons";
import Modal from "../components/Modal";
import { useProjectMutations, useProjects } from "../hooks/useProjects";
import { timeAgo } from "../lib/format";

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
    navigate(`/projects/${project.id}/connect`);
  }

  async function onRename(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (!editing) return;
    await rename.mutateAsync({ id: editing.id, name: name.trim() });
    setEditing(null);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="ui-page-title">Projects</h1>
          <p className="ui-page-desc">
            A project groups the events, endpoints, and keys for one application.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="ui-btn-primary">
          <Icons.plus size={15} />
          New project
        </button>
      </header>

      <ErrorBox message={errorText(error) ?? mutationError} />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="ui-skeleton h-28" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          title="Create your first project"
          body="Projects hold the keys and endpoints for one app. You will be guided through connecting it."
          icon={<Icons.projects size={20} />}
          action={
            <button type="button" onClick={openCreate} className="ui-btn-primary">
              <Icons.plus size={15} />
              New project
            </button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <li
              key={project.id}
              className="ui-card group flex flex-col p-4 transition-colors hover:border-border-strong"
            >
              <Link to={`/projects/${project.id}`} className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold text-fg group-hover:text-accent">
                  {project.name}
                </div>
                <div className="mt-1 text-xs text-muted">
                  Updated {timeAgo(project.updatedAt)}
                </div>
                <div className="ui-mono mt-2 truncate text-[11px] text-faint">{project.id}</div>
              </Link>
              <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-border pt-3">
                <Link
                  to={`/projects/${project.id}/connect`}
                  className="ui-btn-ghost px-2 py-1 text-xs text-accent"
                >
                  Connect
                </Link>
                <button
                  type="button"
                  className="ui-btn-ghost px-2 py-1 text-xs"
                  onClick={() => {
                    openRename(project);
                  }}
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
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              placeholder="demo-shop"
              className="ui-input"
            />
          </FormField>
          <button
            type="submit"
            disabled={create.isPending || name.trim().length === 0}
            className="ui-btn-primary w-full"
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
        <form
          onSubmit={(e) => {
            void onRename(e).catch(() => undefined);
          }}
          className="space-y-4"
        >
          <ErrorBox message={errorText(rename.error)} />
          <FormField label="Name">
            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              className="ui-input"
            />
          </FormField>
          <button
            type="submit"
            disabled={rename.isPending || name.trim().length === 0}
            className="ui-btn-primary w-full"
          >
            {rename.isPending ? "Saving…" : "Save"}
          </button>
        </form>
      </Modal>
    </div>
  );
}