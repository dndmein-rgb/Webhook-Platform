import dns from "node:dns";
import { Agent, type Dispatcher } from "undici";
import { isPublicIp } from "@whk/domain";

export class BlockedAddressError extends Error {
  constructor(readonly address: string) {
    super(`connect to blocked address ${address}`);
    this.name = "BlockedAddressError";
  }
}

export interface SsrfAgentOptions {
  allowPrivateNetworks: boolean;
  connectTimeoutMs: number;
}

/**
 * Undici calls this lookup for every connection. We validate each resolved address
 * before handing it to the socket, so a hostname that re-resolves to a private IP
 * between registration and delivery is rejected at connect time.
 */
export function createSsrfAgent(opts: SsrfAgentOptions): Dispatcher {
  return new Agent({
    connectTimeout: opts.connectTimeoutMs,
    connect: {
      lookup: (hostname, options, callback) => {
        dns.lookup(hostname, { ...options, all: true, order: "verbatim" }, (err, addresses) => {
          if (err) {
            callback(err, "", 4);
            return;
          }
          const list = Array.isArray(addresses) ? addresses : [];
          if (!opts.allowPrivateNetworks) {
            const blocked = list.find((a) => !isPublicIp(a.address));
            if (blocked) {
              callback(new BlockedAddressError(blocked.address), "", 4);
              return;
            }
          }
          const first = list[0];
          if (!first) {
            callback(new Error("no addresses"), "", 4);
            return;
          }
          callback(null, first.address, first.family);
        });
      },
    },
  });
}
