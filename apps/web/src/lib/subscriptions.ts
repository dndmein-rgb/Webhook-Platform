/** Mirrors packages/domain/src/event-type-match.ts so the UI can explain routing. */
export const TEST_EVENT_TYPE = "test.ping";

export function matchesEventType(pattern: string, eventType: string): boolean {
  if (pattern === "*" || pattern === eventType) return true;
  if (pattern.endsWith(".*")) {
    const prefix = pattern.slice(0, -1);
    return eventType.startsWith(prefix) && eventType.length > prefix.length;
  }
  return false;
}

export function receivesEvent(eventTypes: readonly string[], eventType: string): boolean {
  return eventTypes.some((p) => matchesEventType(p, eventType));
}
