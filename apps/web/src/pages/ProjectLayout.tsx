import { NavLink, Outlet, useParams } from "react-router-dom";
import { useProject } from "../hooks/useProjects";
import ErrorBox from "../components/ErrorBox";
import { ApiError } from "../api/client";

const sectionLink = ({ isActive }: { isActive: boolean }) =>
  [
    "block rounded-md px-3 py-2 text-sm transition",
    isActive ? "bg-accent/15 text-accent" : "text-muted hover:bg-border/40 hover:text-white",
  ].join(" ");

export default function ProjectLayout() {
  const { projectId = "" } = useParams();
  const { data: project, error, isLoading } = useProject(projectId);

  if (isLoading) return <p className="text-muted">Loading project…</p>;
  if (error || !project) {
    const msg = error instanceof ApiError ? error.message : "Project not found";
    return <ErrorBox message={msg} />;
  }

  const base = `/projects/${projectId}`;

  return (
    <div className="flex gap-8">
      <aside className="w-52 shrink-0">
        <div className="mb-4">
          <div className="text-xs uppercase tracking-wide text-muted">Project</div>
          <div className="truncate font-semibold">{project.name}</div>
        </div>
        <nav className="flex flex-col gap-1">
          <NavLink to={`${base}/connect`} className={sectionLink}>
            Connect
          </NavLink>
          <NavLink to={base} end className={sectionLink}>
            Overview
          </NavLink>
          <NavLink to={`${base}/endpoints`} className={sectionLink}>
            Endpoints
          </NavLink>
          <NavLink to={`${base}/api-keys`} className={sectionLink}>
            API keys
          </NavLink>
          <NavLink to={`${base}/events`} className={sectionLink}>
            Events
          </NavLink>
          <NavLink to={`${base}/deliveries`} className={sectionLink}>
            Deliveries
          </NavLink>
        </nav>
      </aside>
      <section className="min-w-0 flex-1">
        <Outlet />
      </section>
    </div>
  );
}