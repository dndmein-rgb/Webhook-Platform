import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as projects from "../api/projects";

export const projectKeys = {
  all: ["projects"] as const,
  detail: (id: string) => ["projects", id] as const,
};

export function useProjects() {
  return useQuery({
    queryKey: projectKeys.all,
    queryFn: projects.listProjects,
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: projectKeys.detail(id),
    queryFn: () => projects.getProject(id),
    enabled: id.length > 0,
  });
}

export function useProjectMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: projectKeys.all });

  const create = useMutation({
    mutationFn: (name: string) => projects.createProject(name),
    onSuccess: invalidate,
  });
  const rename = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => projects.renameProject(id, name),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (id: string) => projects.deleteProject(id),
    onSuccess: invalidate,
  });

  return { create, rename, remove };
}
