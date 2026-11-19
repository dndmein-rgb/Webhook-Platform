/** Exhaustiveness guard for switch statements (used by the state machine in Phase 6). */
export function assertNever(value: never, message?: string): never {
  throw new Error(message ?? `Unexpected value: ${JSON.stringify(value)}`);
}
