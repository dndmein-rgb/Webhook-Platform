import { Router, type RequestHandler } from "express";
import type { EventsController } from "./events.controller.js";

export interface EventsRouteGuards {
  /** Guards for list, get and test: user JWT plus project ownership. */
  user: RequestHandler[];
  /** Guards for ingest: API key, project match, and scope. */
  ingest: RequestHandler[];
}

export function createEventsRouter(
  controller: EventsController,
  guards: EventsRouteGuards,
): Router {
  const router = Router({ mergeParams: true });
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.post("/", ...guards.ingest, controller.ingest);
  router.post("/test", ...guards.user, controller.sendTest);
  router.get("/", ...guards.user, controller.list);
  router.get("/:eventId", ...guards.user, controller.get);
  router.delete("/:eventId", ...guards.user, controller.remove);

  return router;
}
