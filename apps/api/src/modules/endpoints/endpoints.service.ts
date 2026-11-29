import { randomUUID } from "node:crypto";
import { isUniqueViolation, type Endpoint, type EndpointStatus } from "@whk/db";
import { checkEndpointUrl } from "@whk/domain";
import { AppError, ConflictError } from "../../lib/errors.js";
import { encryptSecret, generateSigningSecret, type KeyRing } from "../../lib/secret-crypto.js";
import type { AuditService } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";
import {
  assertHostResolvesPublicly,
  endpointUrlRejected,
  type Resolver,
} from "./endpoint-address.js";
import type { EndpointUpdate, EndpointsRepository, NewEndpoint } from "./endpoints.repository.js";
import type { CreateEndpointBody, UpdateEndpointBody } from "./endpoints.schemas.js";

export interface EndpointsServiceOptions {
  allowHttp: boolean;
  allowPrivateNetworks: boolean;
  graceHours: number;
}

export interface EndpointsServiceDeps {
  repo: EndpointsRepository;
  audit: AuditService;
  keyRing: KeyRing;
  resolve: Resolver;
  options: EndpointsServiceOptions;
  now?: () => Date;
}

export interface CreatedEndpoint {
  endpoint: Endpoint;
  signingSecret: string;
}

export interface RotatedSecret {
  secretVersion: number;
  signingSecret: string;
  previousSecretExpiresAt: Date;
  graceHours: number;
}

export interface EndpointHealth {
  id: string;
  status: EndpointStatus;
  consecutiveFailures: number;
  pausedUntil: Date | null;
  reason: string;
  lastSuccess: { at: Date; statusCode: number | null; latencyMs: number | null } | null;
  lastError: {
    at: Date;
    statusCode: number | null;
    errorType: string | null;
    responseBody: string | null;
  } | null;
}

const notFound = () => new AppError(404, "endpoint_not_found", "Endpoint not found");

/** Binds ciphertext to its endpoint. A row copied across endpoints will fail to decrypt. */
const secretAad = (endpointId: string) => `endpoint-secret:${endpointId}`;

/** Plain-language reason for each status, shown to the user. */
export function explainStatus(status: EndpointStatus): string {
  switch (status) {
    case "active":
      return "Receiving deliveries normally.";
    case "user_paused":
      return "Paused by you. Resume it to deliver again.";
    case "paused":
      return "Paused automatically after repeated failures. It is retried after the pause deadline.";
    case "half_open":
      return "Recovering: sending a single test request to check the receiver.";
    case "disabled":
      return "Disabled after the receiver returned 410 Gone or failed recovery checks. Fix the URL, then resume.";
  }
}

export class EndpointsService {
  private readonly now: () => Date;

  constructor(private readonly d: EndpointsServiceDeps) {
    this.now = d.now ?? (() => new Date());
  }

  private async assertUrlAllowed(raw: string): Promise<string> {
    const { allowHttp, allowPrivateNetworks } = this.d.options;
    const check = checkEndpointUrl(raw, { allowHttp, allowPrivateNetworks });
    if (!check.ok) throw endpointUrlRejected(check.reason);
    if (!allowPrivateNetworks) {
      await assertHostResolvesPublicly(check.hostname, this.d.resolve);
    }
    return check.href;
  }

  async create(
    projectId: string,
    actorId: string,
    body: CreateEndpointBody,
    meta: RequestMeta,
  ): Promise<CreatedEndpoint> {
    const url = await this.assertUrlAllowed(body.url);
    const id = randomUUID();
    const signingSecret = generateSigningSecret();

    const data: NewEndpoint = {
      id,
      projectId,
      url,
      eventTypes: [...new Set(body.eventTypes)],
      timeoutMs: body.timeoutMs,
      rateLimitPerMin: body.rateLimitPerMin ?? null,
    };
    const ciphertext = encryptSecret(this.d.keyRing, signingSecret, secretAad(id));
    const endpoint = await this.d.repo.createWithSecret(data, ciphertext);

    await this.d.audit.record({
      actorType: "user",
      actorId,
      projectId,
      action: "endpoint.create",
      resource: "endpoint",
      resourceId: id,
      meta: { eventTypes: data.eventTypes },
      ...meta,
    });
    return { endpoint, signingSecret };
  }

  list(projectId: string): Promise<Endpoint[]> {
    return this.d.repo.listByProject(projectId);
  }

  async get(projectId: string, id: string): Promise<Endpoint> {
    const endpoint = await this.d.repo.findOwned(projectId, id);
    if (!endpoint) throw notFound();
    return endpoint;
  }

  /** Health for one endpoint: status, failure streak, last success, last error, and why. */
  async health(projectId: string, id: string): Promise<EndpointHealth> {
    const endpoint = await this.get(projectId, id);
    const { lastSuccess, lastError } = await this.d.repo.attemptSummary(id);
    return {
      id,
      status: endpoint.status,
      consecutiveFailures: endpoint.consecutiveFailures,
      pausedUntil: endpoint.pausedUntil,
      reason: explainStatus(endpoint.status),
      lastSuccess: lastSuccess
        ? {
            at: lastSuccess.createdAt,
            statusCode: lastSuccess.statusCode,
            latencyMs: lastSuccess.latencyMs ?? null,
          }
        : null,
      lastError: lastError
        ? {
            at: lastError.createdAt,
            statusCode: lastError.statusCode,
            errorType: lastError.errorType,
            responseBody: lastError.responseBody,
          }
        : null,
    };
  }

  async update(
    projectId: string,
    id: string,
    actorId: string,
    patch: UpdateEndpointBody,
    meta: RequestMeta,
  ): Promise<Endpoint> {
    await this.get(projectId, id);

    const data: EndpointUpdate = {};
    if (patch.url !== undefined) data.url = await this.assertUrlAllowed(patch.url);
    if (patch.eventTypes !== undefined) data.eventTypes = [...new Set(patch.eventTypes)];
    if (patch.timeoutMs !== undefined) data.timeoutMs = patch.timeoutMs;
    if (patch.rateLimitPerMin !== undefined) data.rateLimitPerMin = patch.rateLimitPerMin;

    const updated = await this.d.repo.update(projectId, id, data);
    if (!updated) throw notFound();

    await this.d.audit.record({
      actorType: "user",
      actorId,
      projectId,
      action: "endpoint.update",
      resource: "endpoint",
      resourceId: id,
      meta: { fields: Object.keys(data) },
      ...meta,
    });
    return updated;
  }

  pause(projectId: string, id: string, actorId: string, meta: RequestMeta): Promise<Endpoint> {
    return this.transition(projectId, id, "user_paused", ["active"], "pause", actorId, meta);
  }

  resume(projectId: string, id: string, actorId: string, meta: RequestMeta): Promise<Endpoint> {
    return this.transition(
      projectId,
      id,
      "active",
      ["user_paused", "disabled"],
      "resume",
      actorId,
      meta,
      { consecutiveFailures: 0, probeFailures: 0 },
    );
  }

  private async transition(
    projectId: string,
    id: string,
    to: EndpointStatus,
    allowedFrom: EndpointStatus[],
    action: "pause" | "resume",
    actorId: string,
    meta: RequestMeta,
    reset: { consecutiveFailures?: number; probeFailures?: number } = {},
  ): Promise<Endpoint> {
    const current = await this.get(projectId, id);
    if (current.status === to) return current;

    if (action === "resume" && (current.status === "paused" || current.status === "half_open")) {
      throw new ConflictError(
        "Endpoint is recovering automatically from failures; resume is not available yet",
      );
    }
    if (!allowedFrom.includes(current.status)) {
      throw new ConflictError(`Cannot ${action} an endpoint that is ${current.status}`);
    }

    const updated = await this.d.repo.setStatusIf(projectId, id, allowedFrom, to, reset);
    if (!updated) throw new ConflictError("Endpoint status changed concurrently; retry");

    await this.d.audit.record({
      actorType: "user",
      actorId,
      projectId,
      action: `endpoint.${action}`,
      resource: "endpoint",
      resourceId: id,
      meta: { from: current.status, to },
      ...meta,
    });
    return updated;
  }

  async delete(projectId: string, id: string, actorId: string, meta: RequestMeta): Promise<void> {
    if (!(await this.d.repo.delete(projectId, id))) throw notFound();
    await this.d.audit.record({
      actorType: "user",
      actorId,
      projectId,
      action: "endpoint.delete",
      resource: "endpoint",
      resourceId: id,
      ...meta,
    });
  }

  async rotateSecret(
    projectId: string,
    id: string,
    actorId: string,
    meta: RequestMeta,
  ): Promise<RotatedSecret> {
    await this.get(projectId, id);

    const signingSecret = generateSigningSecret();
    const ciphertext = encryptSecret(this.d.keyRing, signingSecret, secretAad(id));
    const graceEndsAt = new Date(this.now().getTime() + this.d.options.graceHours * 3_600_000);

    let secretVersion: number;
    try {
      secretVersion = await this.d.repo.rotateSecret(id, ciphertext, graceEndsAt);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictError("Secret rotation conflicted with another rotation; retry", {
          cause: err,
        });
      }
      throw err;
    }

    await this.d.audit.record({
      actorType: "user",
      actorId,
      projectId,
      action: "endpoint.secret_rotate",
      resource: "endpoint",
      resourceId: id,
      meta: { secretVersion, previousExpiresAt: graceEndsAt.toISOString() },
      ...meta,
    });
    return {
      secretVersion,
      signingSecret,
      previousSecretExpiresAt: graceEndsAt,
      graceHours: this.d.options.graceHours,
    };
  }
}
