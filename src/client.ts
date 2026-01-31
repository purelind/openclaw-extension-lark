/**
 * Lark SDK client wrapper
 * Uses the official @larksuiteoapi/node-sdk
 */

import * as lark from "@larksuiteoapi/node-sdk";
import type { ResolvedLarkAccount } from "./types.js";

// Client cache by appId
const clientCache = new Map<string, lark.Client>();

/**
 * Get or create a Lark client for the given account
 */
export function getLarkClient(account: ResolvedLarkAccount): lark.Client | null {
  const { appId, config } = account;
  const appSecret = config.appSecret;

  if (!appId || !appSecret) {
    return null;
  }

  // Check cache
  const cacheKey = appId;
  const cached = clientCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  // Determine domain
  const domain = config.international
    ? lark.Domain.Lark
    : lark.Domain.Feishu;

  // Create new client
  const client = new lark.Client({
    appId,
    appSecret,
    domain,
    appType: lark.AppType.SelfBuild,
    loggerLevel: lark.LoggerLevel.warn,
  });

  clientCache.set(cacheKey, client);
  return client;
}

/**
 * Clear the client cache (for testing or when credentials change)
 */
export function clearClientCache(): void {
  clientCache.clear();
}

/**
 * Create an event dispatcher for webhook handling
 */
export function createEventDispatcher(opts: {
  encryptKey?: string;
  verificationToken?: string;
}): lark.EventDispatcher {
  return new lark.EventDispatcher({
    encryptKey: opts.encryptKey,
    verificationToken: opts.verificationToken,
    loggerLevel: lark.LoggerLevel.warn,
  });
}

// Re-export useful types and utilities from the SDK
export { lark };
export type { Client } from "@larksuiteoapi/node-sdk";
