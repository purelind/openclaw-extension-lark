/**
 * Tests for Lark client
 */

import { describe, it, expect, beforeEach } from "vitest";
import { getLarkClient, clearClientCache } from "../client.js";
import type { ResolvedLarkAccount } from "../types.js";

describe("getLarkClient", () => {
  beforeEach(() => {
    clearClientCache();
  });

  it("returns null when appId is missing", () => {
    const account: ResolvedLarkAccount = {
      accountId: "default",
      name: "default",
      enabled: true,
      configured: false,
      appId: null,
      config: {},
    };
    expect(getLarkClient(account)).toBeNull();
  });

  it("returns null when appSecret is missing", () => {
    const account: ResolvedLarkAccount = {
      accountId: "default",
      name: "default",
      enabled: true,
      configured: false,
      appId: "cli_test123",
      config: {},
    };
    expect(getLarkClient(account)).toBeNull();
  });

  it("returns a client when properly configured", () => {
    const account: ResolvedLarkAccount = {
      accountId: "default",
      name: "default",
      enabled: true,
      configured: true,
      appId: "cli_test123",
      config: {
        appSecret: "secret_abc",
      },
    };
    const client = getLarkClient(account);
    expect(client).not.toBeNull();
  });

  it("caches clients by appId", () => {
    const account: ResolvedLarkAccount = {
      accountId: "default",
      name: "default",
      enabled: true,
      configured: true,
      appId: "cli_test123",
      config: {
        appSecret: "secret_abc",
      },
    };
    const client1 = getLarkClient(account);
    const client2 = getLarkClient(account);
    expect(client1).toBe(client2);
  });

  it("creates different clients for different appIds", () => {
    const account1: ResolvedLarkAccount = {
      accountId: "acc1",
      name: "Account 1",
      enabled: true,
      configured: true,
      appId: "cli_app1",
      config: { appSecret: "secret1" },
    };
    const account2: ResolvedLarkAccount = {
      accountId: "acc2",
      name: "Account 2",
      enabled: true,
      configured: true,
      appId: "cli_app2",
      config: { appSecret: "secret2" },
    };
    const client1 = getLarkClient(account1);
    const client2 = getLarkClient(account2);
    expect(client1).not.toBe(client2);
  });
});
