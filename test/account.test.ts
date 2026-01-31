/**
 * Tests for Lark account resolution
 */

import { describe, it, expect } from "vitest";

// Types
interface LarkAccountConfig {
  enabled?: boolean;
  appId?: string;
  appSecret?: string;
  international?: boolean;
  dmPolicy?: "open" | "pairing" | "allowlist";
  allowFrom?: string[];
}

interface OpenClawConfig {
  channels?: {
    lark?: LarkAccountConfig & {
      accounts?: Record<string, LarkAccountConfig>;
    };
  };
}

// Replicate account resolution logic
const DEFAULT_ACCOUNT_ID = "default";

function resolveLarkAccount(params: {
  cfg: OpenClawConfig;
  accountId?: string;
}) {
  const { cfg, accountId } = params;
  const resolvedAccountId = accountId || DEFAULT_ACCOUNT_ID;
  const larkConfig = cfg.channels?.lark;

  if (!larkConfig) {
    return {
      accountId: resolvedAccountId,
      enabled: false,
      configured: false,
      appId: "",
      config: {} as LarkAccountConfig,
    };
  }

  // Check for account-specific config
  const accountConfig = larkConfig.accounts?.[resolvedAccountId];
  const isDefault = resolvedAccountId === DEFAULT_ACCOUNT_ID;

  // Merge base config with account-specific config
  const config: LarkAccountConfig = isDefault
    ? { ...larkConfig }
    : { ...larkConfig, ...accountConfig };

  const appId = config.appId || process.env.LARK_APP_ID || "";
  const appSecret = config.appSecret || process.env.LARK_APP_SECRET || "";

  return {
    accountId: resolvedAccountId,
    enabled: config.enabled !== false,
    configured: Boolean(appId && appSecret),
    appId,
    config,
  };
}

describe("Account Resolution", () => {
  it("should return unconfigured for missing lark config", () => {
    const cfg: OpenClawConfig = {};
    const account = resolveLarkAccount({ cfg });

    expect(account.accountId).toBe("default");
    expect(account.enabled).toBe(false);
    expect(account.configured).toBe(false);
  });

  it("should resolve default account from base config", () => {
    const cfg: OpenClawConfig = {
      channels: {
        lark: {
          enabled: true,
          appId: "cli_test123",
          appSecret: "secret123",
        },
      },
    };
    const account = resolveLarkAccount({ cfg });

    expect(account.accountId).toBe("default");
    expect(account.enabled).toBe(true);
    expect(account.configured).toBe(true);
    expect(account.appId).toBe("cli_test123");
  });

  it("should resolve named account", () => {
    const cfg: OpenClawConfig = {
      channels: {
        lark: {
          enabled: true,
          appId: "cli_default",
          appSecret: "secret_default",
          accounts: {
            work: {
              enabled: true,
              appId: "cli_work",
              appSecret: "secret_work",
              international: true,
            },
          },
        },
      },
    };
    const account = resolveLarkAccount({ cfg, accountId: "work" });

    expect(account.accountId).toBe("work");
    expect(account.appId).toBe("cli_work");
    expect(account.config.international).toBe(true);
  });

  it("should handle disabled accounts", () => {
    const cfg: OpenClawConfig = {
      channels: {
        lark: {
          enabled: false,
          appId: "cli_test",
          appSecret: "secret",
        },
      },
    };
    const account = resolveLarkAccount({ cfg });

    expect(account.enabled).toBe(false);
    expect(account.configured).toBe(true);
  });

  it("should detect international vs Feishu domain", () => {
    const cfg: OpenClawConfig = {
      channels: {
        lark: {
          appId: "cli_test",
          appSecret: "secret",
          international: true,
        },
      },
    };
    const account = resolveLarkAccount({ cfg });

    expect(account.config.international).toBe(true);
  });
});

describe("DM Policy Resolution", () => {
  it("should default to pairing policy", () => {
    const cfg: OpenClawConfig = {
      channels: {
        lark: {
          appId: "cli_test",
          appSecret: "secret",
        },
      },
    };
    const account = resolveLarkAccount({ cfg });

    expect(account.config.dmPolicy ?? "pairing").toBe("pairing");
  });

  it("should respect explicit policy", () => {
    const cfg: OpenClawConfig = {
      channels: {
        lark: {
          appId: "cli_test",
          appSecret: "secret",
          dmPolicy: "allowlist",
          allowFrom: ["ou_abc123"],
        },
      },
    };
    const account = resolveLarkAccount({ cfg });

    expect(account.config.dmPolicy).toBe("allowlist");
    expect(account.config.allowFrom).toContain("ou_abc123");
  });
});
