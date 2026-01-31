/**
 * Tests for account resolution
 */

import { describe, it, expect } from "vitest";
import {
  listLarkAccountIds,
  resolveLarkAccount,
  resolveDefaultLarkAccountId,
  DEFAULT_ACCOUNT_ID,
} from "../accounts.js";

describe("listLarkAccountIds", () => {
  it("returns empty array when no lark config", () => {
    const cfg = { channels: {} };
    expect(listLarkAccountIds(cfg)).toEqual([]);
  });

  it("returns default when base config has appId", () => {
    const cfg = {
      channels: {
        lark: {
          appId: "cli_test123",
          appSecret: "secret",
        },
      },
    };
    expect(listLarkAccountIds(cfg)).toEqual(["default"]);
  });

  it("returns explicit account ids", () => {
    const cfg = {
      channels: {
        lark: {
          accounts: {
            work: { appId: "cli_work", appSecret: "secret1" },
            personal: { appId: "cli_personal", appSecret: "secret2" },
          },
        },
      },
    };
    const ids = listLarkAccountIds(cfg);
    expect(ids).toContain("work");
    expect(ids).toContain("personal");
  });

  it("includes both base and explicit accounts", () => {
    const cfg = {
      channels: {
        lark: {
          appId: "cli_base",
          accounts: {
            other: { appId: "cli_other", appSecret: "secret" },
          },
        },
      },
    };
    const ids = listLarkAccountIds(cfg);
    expect(ids).toContain("default");
    expect(ids).toContain("other");
  });
});

describe("resolveLarkAccount", () => {
  it("returns unconfigured account when no config", () => {
    const cfg = { channels: {} };
    const account = resolveLarkAccount({ cfg });
    expect(account.configured).toBe(false);
    expect(account.enabled).toBe(false);
    expect(account.accountId).toBe(DEFAULT_ACCOUNT_ID);
  });

  it("resolves base config as default account", () => {
    const cfg = {
      channels: {
        lark: {
          appId: "cli_test",
          appSecret: "secret123",
          enabled: true,
        },
      },
    };
    const account = resolveLarkAccount({ cfg });
    expect(account.accountId).toBe("default");
    expect(account.configured).toBe(true);
    expect(account.enabled).toBe(true);
    expect(account.appId).toBe("cli_test");
  });

  it("resolves explicit account", () => {
    const cfg = {
      channels: {
        lark: {
          accounts: {
            work: {
              appId: "cli_work",
              appSecret: "work_secret",
              name: "Work Account",
            },
          },
        },
      },
    };
    const account = resolveLarkAccount({ cfg, accountId: "work" });
    expect(account.accountId).toBe("work");
    expect(account.name).toBe("Work Account");
    expect(account.configured).toBe(true);
    expect(account.appId).toBe("cli_work");
  });

  it("inherits base config in explicit account", () => {
    const cfg = {
      channels: {
        lark: {
          appId: "cli_base",
          accounts: {
            work: {
              appSecret: "work_secret",
            },
          },
        },
      },
    };
    const account = resolveLarkAccount({ cfg, accountId: "work" });
    expect(account.appId).toBe("cli_base");
    expect(account.config.appSecret).toBe("work_secret");
  });

  it("returns unconfigured for unknown account", () => {
    const cfg = {
      channels: {
        lark: {
          appId: "cli_test",
        },
      },
    };
    const account = resolveLarkAccount({ cfg, accountId: "unknown" });
    expect(account.configured).toBe(false);
    expect(account.enabled).toBe(false);
  });
});

describe("resolveDefaultLarkAccountId", () => {
  it("returns default when no accounts", () => {
    const cfg = { channels: {} };
    expect(resolveDefaultLarkAccountId(cfg)).toBe(DEFAULT_ACCOUNT_ID);
  });

  it("returns first account id", () => {
    const cfg = {
      channels: {
        lark: {
          appId: "cli_test",
        },
      },
    };
    expect(resolveDefaultLarkAccountId(cfg)).toBe("default");
  });
});
