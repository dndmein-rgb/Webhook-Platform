export interface ReadinessCheck {
  readonly name: string;
  readonly check: () => Promise<void>;
}

export interface ReadinessResult {
  ok: boolean;
  checks: Record<string, "ok" | "fail">;
}

const DEFAULT_CHECK_TIMEOUT_MS = 2_000;

async function runCheck(check: ReadinessCheck, timeoutMs: number): Promise<"ok" | "fail"> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`readiness check "${check.name}" timed out`));
    }, timeoutMs);
  });

  try {
    await Promise.race([check.check(), timeout]);
    return "ok";
  } catch {
    return "fail";
  } finally {
    clearTimeout(timer);
  }
}

export function createHealthService(
  checks: readonly ReadinessCheck[],
  timeoutMs = DEFAULT_CHECK_TIMEOUT_MS,
) {
  return {
    /** Liveness: the process is up. Never depends on downstream systems. */
    live: () => ({ status: "ok" as const }),

    /** Readiness: dependencies are reachable (Postgres + Redis get registered in Phase 1+). */
    async ready(): Promise<ReadinessResult> {
      const results = await Promise.all(
        checks.map(async (c) => [c.name, await runCheck(c, timeoutMs)] as const),
      );
      return {
        ok: results.every(([, status]) => status === "ok"),
        checks: Object.fromEntries(results),
      };
    },
  };
}

export type HealthService = ReturnType<typeof createHealthService>;
