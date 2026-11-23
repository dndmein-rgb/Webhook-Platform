import type { Redis } from "ioredis";

const ACQUIRE_LUA = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current >= tonumber(ARGV[1]) then return 0 end
redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ARGV[2])
return 1
`;

const RELEASE_LUA = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current <= 1 then redis.call('DEL', KEYS[1]) return 0 end
redis.call('DECR', KEYS[1])
return 1
`;

export class CapExceededError extends Error {
  constructor(readonly endpointId: string) {
    super(`concurrency cap reached for endpoint ${endpointId}`);
    this.name = "CapExceededError";
  }
}

export interface ConcurrencyCap {
  acquire(endpointId: string): Promise<() => Promise<void>>;
}

/**
 * The TTL is a safety net for crashed workers. It must exceed the longest possible
 * send (timeout max + overhead), otherwise slots leak into the cap while still in use.
 */
export function createConcurrencyCap(
  redis: Redis,
  cap: number,
  ttlSeconds: number,
): ConcurrencyCap {
  return {
    async acquire(endpointId) {
      const key = `cap:endpoint:${endpointId}`;
      const granted = await redis.eval(ACQUIRE_LUA, 1, key, String(cap), String(ttlSeconds));
      if (granted !== 1) throw new CapExceededError(endpointId);
      let released = false;
      return async () => {
        if (released) return;
        released = true;
        await redis.eval(RELEASE_LUA, 1, key);
      };
    },
  };
}
