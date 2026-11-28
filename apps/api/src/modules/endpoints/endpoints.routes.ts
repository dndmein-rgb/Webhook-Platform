import { Router, type RequestHandler } from "express";
import type { EndpointsController } from "./endpoints.controller.js";

export function createEndpointsRouter(
  controller: EndpointsController,
  guards: RequestHandler[],
): Router {
  const router = Router({ mergeParams: true });

  router.use(...guards, (_req, res, next) => {
    res.set("Cache-Control", "no-store"); // responses may carry signing secrets
    next();
  });

  router.post("/", controller.create);
  router.get("/", controller.list);
  router.get("/:endpointId", controller.get);
  router.get("/:endpointId/health", controller.health);
  router.patch("/:endpointId", controller.update);
  router.delete("/:endpointId", controller.remove);
  router.post("/:endpointId/pause", controller.pause);
  router.post("/:endpointId/resume", controller.resume);
  router.post("/:endpointId/secrets/rotate", controller.rotateSecret);

  return router;
}
