import { Router, type RequestHandler } from "express";
import type { ProjectsController } from "./projects.controller.js";

export function createProjectsRouter(o: {
  controller: ProjectsController;
  authenticate: RequestHandler;
  requireOwner: RequestHandler;
}): Router {
  // Auth is applied per route on purpose. A router-wide `router.use(authenticate)`
  // would also gate nested routes such as /v1/projects/:id/events, which must accept API keys.
  const router = Router();

  router.post("/", o.authenticate, o.controller.create);
  router.get("/", o.authenticate, o.controller.list);
  router.get("/:projectId", o.authenticate, o.requireOwner, o.controller.get);
  router.patch("/:projectId", o.authenticate, o.requireOwner, o.controller.rename);
  router.delete("/:projectId", o.authenticate, o.requireOwner, o.controller.remove);

  return router;
}
