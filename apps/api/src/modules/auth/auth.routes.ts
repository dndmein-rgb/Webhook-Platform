import { Router, type RequestHandler } from "express";
import type { AuthController } from "./auth.controller.js";

export interface AuthRouterOptions {
  controller: AuthController;
  authenticate: RequestHandler;
  limits: {
    register: RequestHandler;
    login: RequestHandler;
    refresh: RequestHandler;
  };
}

export function createAuthRouter(o: AuthRouterOptions): Router {
  const router = Router();

  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.get("/me", o.authenticate, o.controller.me);
  router.post("/register", o.limits.register, o.controller.register);

  router.post("/login", o.limits.login, o.controller.login);

  router.post("/refresh", o.limits.refresh, o.controller.refresh);

  router.post("/logout", o.controller.logout);

  router.post("/logout-all", o.authenticate, o.controller.logoutAll);

  return router;
}
