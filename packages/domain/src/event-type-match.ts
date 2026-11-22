/**
 * Does a subscription pattern match an event type?
 *   "*"        matches everything
 *   "a.b"      matches exactly "a.b"
 *   "a.*"      matches "a.anything" (one or more segments), not "a" itself
 */
export function matchesEventType(pattern: string, eventType: string): boolean {
  if (pattern === "*") return true;
  if (pattern === eventType) return true;
  if (pattern.endsWith(".*")) {
    const prefix = pattern.slice(0, -1); // keeps the dot: "a."
    return eventType.startsWith(prefix) && eventType.length > prefix.length;
  }
  return false;
}

/** An endpoint receives an event if any of its patterns matches. */
export function endpointWantsEvent(subscriptions: readonly string[], eventType: string): boolean {
  return subscriptions.some((p) => matchesEventType(p, eventType));
}
