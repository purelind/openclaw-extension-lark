/**
 * Lark account resolution utilities
 */

import type { LarkChannelConfig, ResolvedLarkAccount } from "./types.js";

export const DEFAULT_ACCOUNT_ID = "default";

interface ConfigWithChannels {
  channels?: {
    lark?: LarkChannelConfig;
  };
}

/**
 * List all configured account IDs
 */
export function listLarkAccountIds(cfg: ConfigWithChannels): string[] {
  const larkConfig = cfg.channels?.lark;
  if (!larkConfig) return [];

  const accountIds = new Set<string>();

  // Check for base-level config (implicit default account)
  if (larkConfig.appId) {
    accountIds.add(DEFAULT_ACCOUNT_ID);
  }

  // Add explicit accounts
  if (larkConfig.accounts) {
    for (const accountId of Object.keys(larkConfig.accounts)) {
      accountIds.add(accountId);
    }
  }

  return Array.from(accountIds);
}

/**
 * Resolve a specific account configuration
 */
export function resolveLarkAccount(opts: {
  cfg: ConfigWithChannels;
  accountId?: string | null;
}): ResolvedLarkAccount {
  const { cfg, accountId } = opts;
  const resolvedId = accountId ?? DEFAULT_ACCOUNT_ID;
  const larkConfig = cfg.channels?.lark;

  if (!larkConfig) {
    return {
      accountId: resolvedId,
      name: resolvedId,
      enabled: false,
      configured: false,
      appId: null,
      config: {},
    };
  }

  // Check if this is an explicit account
  const accountConfig = larkConfig.accounts?.[resolvedId];

  if (accountConfig) {
    const appId = accountConfig.appId ?? larkConfig.appId ?? null;
    return {
      accountId: resolvedId,
      name: accountConfig.name ?? resolvedId,
      enabled: accountConfig.enabled ?? true,
      configured: Boolean(appId && accountConfig.appSecret),
      appId,
      config: {
        ...larkConfig,
        ...accountConfig,
      },
    };
  }

  // Fall back to base config for default account
  if (resolvedId === DEFAULT_ACCOUNT_ID) {
    const appId = larkConfig.appId ?? null;
    return {
      accountId: DEFAULT_ACCOUNT_ID,
      name: DEFAULT_ACCOUNT_ID,
      enabled: larkConfig.enabled ?? true,
      configured: Boolean(appId && larkConfig.appSecret),
      appId,
      config: larkConfig,
    };
  }

  // Unknown account
  return {
    accountId: resolvedId,
    name: resolvedId,
    enabled: false,
    configured: false,
    appId: null,
    config: {},
  };
}

/**
 * Get the default account ID
 */
export function resolveDefaultLarkAccountId(cfg: ConfigWithChannels): string {
  const accountIds = listLarkAccountIds(cfg);
  return accountIds[0] ?? DEFAULT_ACCOUNT_ID;
}
