import type { RateLimitOptions } from "../../middleware/rate-limit.js";

export const AUTH_RATE_LIMITS = {
  register: {
    name: "register",
    limit: 10,
    windowSeconds: 3600,
  },
  login: {
    name: "login",
    limit: 30,
    windowSeconds: 900,
  },
  refresh: {
    name: "refresh",
    limit: 60,
    windowSeconds: 60,
  },
} satisfies Record<string, RateLimitOptions>;
