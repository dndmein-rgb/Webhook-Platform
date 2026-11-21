import { createHash } from "node:crypto";
import type { Redis } from "ioredis";

export interface LockoutOptions {
  maxPerAccountIp: number;
  maxPerIp: number;
  windowSeconds: number;
}

const DEFAULTS: LockoutOptions = { maxPerAccountIp: 8, maxPerIp: 40, windowSeconds: 900 };

export class LoginLockout {
  constructor(
    private readonly redis: Redis,
    private readonly opts: LockoutOptions = DEFAULTS,
  ) {}

  private pairKey(email: string, ip: string): string {
    const h = createHash("sha256").update(email).digest("hex").slice(0, 32); // no raw emails in Redis
    return `lockout:acct:${h}:${ip}`;
  }

  private ipKey(ip: string): string {
    return `lockout:ip:${ip}`;
  }

  async isLocked(email: string, ip: string): Promise<boolean> {
    const [pair, perIp] = await this.redis.mget(this.pairKey(email, ip), this.ipKey(ip));
    return (
      Number(pair ?? 0) >= this.opts.maxPerAccountIp || Number(perIp ?? 0) >= this.opts.maxPerIp
    );
  }

  async recordFailure(email: string, ip: string): Promise<void> {
    const m = this.redis.multi();
    for (const key of [this.pairKey(email, ip), this.ipKey(ip)]) {
      m.incr(key);
      m.expire(key, this.opts.windowSeconds, "NX"); // fixed window: don't extend on each failure
    }
    await m.exec();
  }

  async clear(email: string, ip: string): Promise<void> {
    await this.redis.del(this.pairKey(email, ip)); // per-IP counter intentionally keeps counting
  }
}
