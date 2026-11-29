import { NavLink, Outlet, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import ErrorBox from "../components/ErrorBox";
import { Icons } from "../components/Icons";
import { useProject } from "../hooks/useProjects";

const sectionLink = ({ isActive }: { isActive: boolean }) =>
  [
    "group flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150",
    isActive
      ? "bg-accent-muted text-accent"
      : "text-muted hover:bg-surface hover:text-fg",
  ].join(" ");

const links = [
  { to: "connect", label: "Connect", icon: Icons.connect, end: false },
  { to: "", label: "Overview", icon: Icons.overview, end: true },
  { to: "endpoints", label: "Endpoints", icon: Icons.endpoint, end: false },
  { to: "api-keys", label: "API keys", icon: Icons.key, end: false },
  { to: "events", label: "Events", icon: Icons.event, end: false },
  { to: "deliveries", label: "Deliveries", icon: Icons.delivery, end: false },
  { to: "activity", label: "Activity", icon: Icons.activity, end: false },
] as const;

export default function ProjectLayout() {
  const { projectId = "" } = useParams();
  const { data: project, error, isLoading } = useProject(projectId);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="ui-skeleton h-4 w-24" />
        <div className="ui-skeleton h-6 w-48" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[200px_1fr]">
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="ui-skeleton h-8 w-full" />
            ))}
          </div>
          <div className="ui-skeleton h-64 w-full" />
        </div>
      </div>
    );
  }

  if (error || !project) {
    const msg = error instanceof ApiError ? error.message : "Project not found";
    return <ErrorBox message={msg} />;
  }

  const base = `/projects/${projectId}`;

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
      <aside className="w-full shrink-0 lg:w-[200px]">
        <div className="mb-4">
          <div className="ui-section-label">Project</div>
          <div className="mt-1 truncate text-[15px] font-semibold tracking-tight text-fg">
            {project.name}
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.label}
                to={item.to ? `${base}/${item.to}` : base}
                end={item.end}
                className={sectionLink}
              >
                <Icon size={15} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <section className="min-w-0 flex-1">
        <Outlet />
      </section>
    </div>
  );
}