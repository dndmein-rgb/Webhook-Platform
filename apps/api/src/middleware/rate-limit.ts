import type { Request, RequestHandler } from "express";
import type { Redis } from "ioredis";
import type { Logger } from "@whk/observability";

import { AppError } from "../lib/errors.js";
import { clientIp } from "../lib/request.js";

export interface RateLimitOptions {
  name: string;
  limit: number;
  windowSeconds: number;
  keyBy?: (req: Request) => string;
}

export function createRateLimiter(redis: Redis, logger: Logger) {
  return (options: RateLimitOptions): RequestHandler =>
    async (req, res, next) => {
      const identifier = options.keyBy?.(req) ?? clientIp(req);
      const key = `rl:${options.name}:${identifier}`;

      try {
        const results = await redis
          .multi()
          .incr(key)
          .expire(key, options.windowSeconds, "NX")
          .ttl(key)
          .exec();

        if (!results) {
          throw new Error("Redis transaction returned no results");
        }

        // Check for individual Redis command errors.
        for (const [error] of results) {
          if (error) throw error;
        }

        const count = Number(results[0]?.[1]);
        const ttl = Number(results[2]?.[1]);

        if (!Number.isSafeInteger(count) || count < 1) {
          throw new Error("Invalid rate-limit counter returned by Redis");
        }

        if (!Number.isFinite(ttl)) {
          throw new Error("Invalid rate-limit TTL returned by Redis");
        }

        res.setHeader("RateLimit-Limit", String(options.limit));
        res.setHeader("RateLimit-Remaining", String(Math.max(0, options.limit - count)));

        if (count > options.limit) {
          const retryAfter = Math.max(ttl, 1);

          res.setHeader("Retry-After", String(retryAfter));

          next(new AppError(429, "rate_limited", "Too many requests"));

          return;
        }

        next();
      } catch (err) {
        logger.warn({ err, limiter: options.name }, "Rate limiter unavailable, failing open");

        // Fail open: allow the request if Redis is unavailable.
        next();
      }
    };
}
