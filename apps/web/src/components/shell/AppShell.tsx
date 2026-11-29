import { useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { Button } from "../ui/Button";
import { Icon, type IconName } from "./icons";
import { useProject } from "../../hooks/useProjects";

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

function navFor(projectId: string | undefined): NavItem[] {
  if (!projectId) return [{ to: "/projects", label: "Projects", icon: "overview", end: true }];
  const base = `/projects/${projectId}`;
  return [
    { to: `${base}/connect`, label: "Get started", icon: "started" },
    { to: base, label: "Overview", icon: "overview", end: true },
    { to: `${base}/endpoints`, label: "Endpoints", icon: "endpoints" },
    { to: `${base}/events`, label: "Events", icon: "events" },
    { to: `${base}/deliveries`, label: "Deliveries", icon: "deliveries" },
    { to: `${base}/api-keys`, label: "API keys", icon: "keys" },
    { to: `${base}/activity`, label: "Activity", icon: "activity" },
  ];
}

interface TooltipProps {
  label: string;
  show: boolean;
  children: ReactNode;
}

/** Shows a label to the right of the item, only when the sidebar is collapsed. */
function Tooltip({ label, show, children }: TooltipProps) {
  if (!show) return <>{children}</>;
  return (
    <div className="group/tip relative">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-border-strong bg-[#0d1120]/95 px-2.5 py-1.5 text-xs font-medium text-fg opacity-0 shadow-lg backdrop-blur transition duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100"
      >
        {label}
      </span>
    </div>
  );
}

export default function AppShell() {
  const { projectId } = useParams<{ projectId: string }>();
  const project = useProject(projectId ?? "");
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const items = navFor(projectId);

  const signOut = (): void => {
    void logout().finally(() => {
      navigate("/login");
    });
  };

  const linkBase = "flex items-center rounded-xl text-[13px] font-medium transition";
  const linkSize = collapsed ? "h-11 w-11 justify-center mx-auto" : "gap-3 px-3 py-2.5";

  return (
    <div className="flex min-h-screen">
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-black/20 backdrop-blur-xl transition-[width] duration-200 md:flex ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <div
          className={`flex items-center py-5 ${collapsed ? "justify-center" : "justify-between px-4"}`}
        >
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-accent to-violet text-white shadow-lg">
              <Icon name="logo" className="h-4 w-4" />
            </div>
            {!collapsed ? (
              <span className="text-sm font-semibold tracking-tight">Webhooks</span>
            ) : null}
          </div>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => {
                setCollapsed(true);
              }}
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-muted transition hover:bg-white/5 hover:text-fg"
            >
              <Icon name="collapse" className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <nav className={`flex flex-1 flex-col gap-1.5 ${collapsed ? "items-center px-2" : "px-3"}`}>
          {items.map((item) => (
            <Tooltip key={item.to} label={item.label} show={collapsed}>
              <NavLink
                to={item.to}
                end={item.end === true}
                aria-label={item.label}
                className={({ isActive }) =>
                  `${linkBase} ${linkSize} ${
                    isActive
                      ? "bg-white/10 text-fg shadow-inner"
                      : "text-fg-secondary hover:bg-white/5 hover:text-fg"
                  }`
                }
              >
                <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </NavLink>
            </Tooltip>
          ))}
        </nav>

        <div
          className={`border-t border-border p-3 ${collapsed ? "flex flex-col items-center gap-2" : ""}`}
        >
          {collapsed ? (
            <>
              <Tooltip label="Expand sidebar" show>
                <button
                  type="button"
                  onClick={() => {
                    setCollapsed(false);
                  }}
                  aria-label="Expand sidebar"
                  className="grid h-11 w-11 place-items-center rounded-xl text-fg-secondary transition hover:bg-white/5 hover:text-fg"
                >
                  <Icon name="expand" className="h-[18px] w-[18px]" />
                </button>
              </Tooltip>
              <Tooltip label={`Sign out (${user?.email ?? ""})`} show>
                <button
                  type="button"
                  onClick={signOut}
                  aria-label="Sign out"
                  className="grid h-11 w-11 place-items-center rounded-xl text-fg-secondary transition hover:bg-danger/10 hover:text-danger"
                >
                  <Icon name="logout" className="h-[18px] w-[18px]" />
                </button>
              </Tooltip>
            </>
          ) : (
            <>
              <p className="mb-2 truncate px-2 text-xs text-muted">{user?.email}</p>
              <button
                type="button"
                onClick={signOut}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-fg-secondary transition hover:bg-danger/10 hover:text-danger"
              >
                <Icon name="logout" className="h-[18px] w-[18px] shrink-0" />
                <span>Sign out</span>
              </button>
            </>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-black/25 px-5 backdrop-blur-xl md:px-8">
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
            <Link to="/projects" className="shrink-0 text-muted transition hover:text-fg">
              Projects
            </Link>
            {projectId ? (
              <>
                <span aria-hidden className="text-faint">
                  /
                </span>
                <span className="truncate font-medium text-fg">
                  {project.data?.name ?? "Loading…"}
                </span>
              </>
            ) : null}
          </nav>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              navigate("/projects");
            }}
          >
            All projects
          </Button>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
