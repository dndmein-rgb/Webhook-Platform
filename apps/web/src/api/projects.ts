import { api } from "./client";
import type { Page, Project } from "./types";

export function listProjects(): Promise<Page<Project>> {
  return api<{ data: Project[] }>("/v1/projects").then((r) => ({
    data: r.data,
    nextCursor: null,
  }));
}

export function getProject(id: string): Promise<Project> {
  return api<Project>(`/v1/projects/${id}`);
}

export function createProject(name: string): Promise<Project> {
  return api<Project>("/v1/projects", { method: "POST", body: { name } });
}

export function renameProject(id: string, name: string): Promise<Project> {
  return api<Project>(`/v1/projects/${id}`, { method: "PATCH", body: { name } });
}

export function deleteProject(id: string): Promise<void> {
  return api<undefined>(`/v1/projects/${id}`, { method: "DELETE" });
}
