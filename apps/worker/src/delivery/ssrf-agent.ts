import dns, { type LookupAddress } from "node:dns";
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
 * undici calls this lookup for every connection. Each resolved address is validated
 * before the socket is opened, so a hostname that re-resolves to a private IP after
 * registration is rejected at connect time (DNS-rebinding defence).
 *
 * Node may request either a single address (all: false) or the full list (all: true,
 * used by happy-eyeballs / autoSelectFamily). Both shapes must be supported.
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

          const list: LookupAddress[] = Array.isArray(addresses) ? addresses : [];

          if (list.length === 0) {
            callback(new Error(`no addresses for ${hostname}`), "", 4);
            return;
          }

          if (!opts.allowPrivateNetworks) {
            const blocked = list.find((a) => !isPublicIp(a.address));
            if (blocked) {
              callback(new BlockedAddressError(blocked.address), "", 4);
              return;
            }
          }

          if (options.all === true) {
            // Array form: required when Node asked for every address.
            callback(null, list);
            return;
          }

          const first = list[0];
          if (!first) {
            callback(new Error(`no addresses for ${hostname}`), "", 4);
            return;
          }
          callback(null, first.address, first.family);
        });
      },
    },
  });
}
