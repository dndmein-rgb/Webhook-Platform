export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export interface Page<T> {
  data: T[];
  nextCursor: string | null;
}

export interface User {
  id: string;
  email: string;
}

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export type EndpointStatus = "active" | "user_paused" | "paused" | "half_open" | "disabled";

export interface Endpoint {
  id: string;
  url: string;
  status: EndpointStatus;
  eventTypes: string[];
  timeoutMs: number;
  rateLimitPerMin: number | null;
  consecutiveFailures: number;
  pausedUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EndpointHealth {
  id: string;
  status: EndpointStatus;
  consecutiveFailures: number;
  pausedUntil: string | null;
  reason: string;
  lastSuccess: { at: string; statusCode: number | null; latencyMs: number | null } | null;
  lastError: {
    at: string;
    statusCode: number | null;
    errorType: string | null;
    responseBody: string | null;
  } | null;
}

export type ApiKeyScope = "events:write" | "endpoints:write";

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface EventRecord {
  id: string;
  type: string;
  payload: unknown;
  createdAt: string;
}

export type DeliveryStatus = "pending" | "in_flight" | "succeeded" | "dead";

export interface Delivery {
  id: string;
  eventId: string;
  endpointId: string;
  replayOfId: string | null;
  status: DeliveryStatus;
  attemptCount: number;
  nextAttemptAt: string;
  deadReason: string | null;
  deadAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryAttempt {
  id: string;
  deliveryId: string;
  attemptNo: number;
  statusCode: number | null;
  latencyMs: number | null;
  responseBody: string | null;
  errorType: string | null;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  actorType: "user" | "api_key" | "system";
  actorId: string | null;
  action: string;
  resource: string | null;
  resourceId: string | null;
  meta: unknown;
  createdAt: string;
}

export interface ReplayDeadResult {
  matched: number;
  limit: number;
  willReplay: number;
  dryRun: boolean;
  replayId: string | null;
  deliveryIds: string[];
}
