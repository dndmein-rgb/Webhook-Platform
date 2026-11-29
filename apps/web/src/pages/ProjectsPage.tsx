import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Project } from "../api/types";
import { Button } from "../components/ui/Button";
import { ConfirmDelete } from "../components/ui/ConfirmDelete";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { SkeletonCard } from "../components/ui/Skeleton";
import { useProjectMutations, useProjects } from "../hooks/useProjects";
import { timeAgo } from "../lib/format";

function messageOf(err: unknown): string | null {
  if (!err) return null;
  return err instanceof ApiError ? err.message : "Something went wrong. Try again.";
}

export default function ProjectsPage() {
  const navigate = useNavigate();
  const { data, isLoading, error } = useProjects();
  const { create, remove } = useProjectMutations();

  const [open, setOpen] = useState<boolean>(false);
  const [name, setName] = useState<string>("");
  const [target, setTarget] = useState<Project | null>(null);

  const projects: Project[] = data?.data ?? [];

  const onCreate = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const project = await create.mutateAsync(name.trim());
    setOpen(false);
    setName("");
    navigate(`/projects/${project.id}/connect`);
  };

  const onDelete = async (): Promise<void> => {
    if (!target) return;
    await remove.mutateAsync(target.id);
    setTarget(null);
  };

  return (
    <>
      <PageHeader
        title="Projects"
        description="Each project isolates the endpoints, keys, and events for one application."
        actions={
          <Button
            onClick={() => {
              setOpen(true);
            }}
          >
            + New project
          </Button>
        }
      />

      <ErrorBanner message={messageOf(error)} />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} className="h-36" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon="🚀"
          title="Create your first project"
          body="A project groups the API keys, endpoints, and deliveries for one app. You'll be guided through connecting it in about two minutes."
          action={
            <Button
              onClick={() => {
                setOpen(true);
              }}
            >
              Create project
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <li
              key={p.id}
              className="glass group relative p-5 transition hover:-translate-y-0.5 hover:border-border-strong"
            >
              <button
                type="button"
                onClick={() => {
                  navigate(`/projects/${p.id}`);
                }}
                className="block w-full text-left"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-accent/30 to-violet/30 text-sm font-semibold">
                    {p.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-xs text-muted group-hover:text-fg-secondary">Open →</span>
                </div>
                <h3 className="mt-4 truncate text-base font-semibold">{p.name}</h3>
                <p className="mt-1 text-xs text-muted">Updated {timeAgo(p.updatedAt)}</p>
                <p className="mono mt-3 truncate text-[11px] text-faint">{p.id}</p>
              </button>

              <button
                type="button"
                aria-label={`Delete ${p.name}`}
                onClick={() => {
                  setTarget(p);
                }}
                className="absolute right-3 bottom-3 rounded-lg px-2 py-1 text-xs text-muted opacity-0 transition hover:bg-danger/10 hover:text-danger focus:opacity-100 group-hover:opacity-100"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={open}
        title="New project"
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
          <label className="block space-y-2">
            <span className="text-sm font-medium text-fg-secondary">Project name</span>
            <Input
              required
              maxLength={100}
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              placeholder="e.g. checkout-service"
            />
          </label>
          <Button
            type="submit"
            className="w-full"
            loading={create.isPending}
            disabled={name.trim().length === 0}
          >
            Create project
          </Button>
        </form>
      </Modal>

      <ConfirmDelete
        open={target !== null}
        title="Delete project?"
        description="This permanently deletes the project along with its endpoints, API keys, events, and deliveries. This cannot be undone."
        {...(target ? { confirmText: target.name } : {})}
        busy={remove.isPending}
        error={messageOf(remove.error)}
        onConfirm={() => {
          void onDelete();
        }}
        onClose={() => {
          setTarget(null);
        }}
      />
    </>
  );
}
