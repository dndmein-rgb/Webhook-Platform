import { useParams } from "react-router-dom";
import { useProject } from "../hooks/useProjects";

export default function ProjectOverview() {
  const { projectId = "" } = useParams();
  const { data } = useProject(projectId);

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">{data?.name}</h1>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted">Project ID</dt>
        <dd className="font-mono">{projectId}</dd>
        <dt className="text-muted">Created</dt>
        <dd>{data ? new Date(data.createdAt).toLocaleString() : "—"}</dd>
      </dl>
    </div>
  );
}