import { Router, type RequestHandler } from "express";
import type { ApiKeysController } from "./api-keys.controller.js";

export function createApiKeysRouter(
  controller: ApiKeysController,
  guards: RequestHandler[],
): Router {
  const router = Router({ mergeParams: true });

  router.use(...guards, (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.post("/", controller.create);
  router.get("/", controller.list);
  router.delete("/:keyId", controller.revoke);

  return router;
}
