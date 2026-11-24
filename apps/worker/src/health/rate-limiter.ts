import type { Redis } from "ioredis";

// KEYS[1] = bucket key; ARGV: capacity, refillPerSec, nowMs, cost
// Returns [allowed (0/1), retryAfterMs]
const TAKE_LUA = `
local capacity = tonumber(ARGV[1])
local refill = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])

local data = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(data[1]) or capacity
local ts = tonumber(data[2]) or now

local elapsed = math.max(0, now - ts) / 1000
tokens = math.min(capacity, tokens + elapsed * refill)

if tokens >= cost then
  tokens = tokens - cost
  redis.call('HMSET', KEYS[1], 'tokens', tokens, 'ts', now)
  redis.call('PEXPIRE', KEYS[1], math.ceil(capacity / refill * 1000) + 1000)
  return {1, 0}
end

redis.call('HMSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(capacity / refill * 1000) + 1000)
local wait = math.ceil((cost - tokens) / refill * 1000)
return {0, wait}
`;

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterMs: number;
}

export interface TokenBucket {
  take(endpointId: string, capacityPerMin: number, nowMs: number): Promise<RateLimitDecision>;
}

export function createTokenBucket(redis: Redis): TokenBucket {
  return {
    async take(endpointId, capacityPerMin, nowMs) {
      const capacity = capacityPerMin;
      const refillPerSec = capacityPerMin / 60;
      const res = (await redis.eval(
        TAKE_LUA,
        1,
        `rl:bucket:${endpointId}`,
        String(capacity),
        String(refillPerSec),
        String(nowMs),
        "1",
      )) as [number, number];
      return { allowed: res[0] === 1, retryAfterMs: res[1] };
    },
  };
}
