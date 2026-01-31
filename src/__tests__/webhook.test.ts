/**
 * Tests for webhook handling
 */

import { describe, it, expect, vi } from "vitest";
import { resolveWebhookPath, DEFAULT_WEBHOOK_PATH, handleLarkWebhookRequest, createLarkEventDispatcher } from "../webhook.js";
import type { ResolvedLarkAccount, ParsedMessage } from "../types.js";

const mockAccount: ResolvedLarkAccount = {
  accountId: "default",
  name: "default",
  enabled: true,
  configured: true,
  appId: "cli_test",
  config: {
    verificationToken: "test_token_123",
  },
};

describe("resolveWebhookPath", () => {
  it("returns default path when not configured", () => {
    const account: ResolvedLarkAccount = {
      ...mockAccount,
      config: {},
    };
    expect(resolveWebhookPath(account)).toBe(DEFAULT_WEBHOOK_PATH);
  });

  it("returns configured path", () => {
    const account: ResolvedLarkAccount = {
      ...mockAccount,
      config: { webhookPath: "/custom/lark" },
    };
    expect(resolveWebhookPath(account)).toBe("/custom/lark");
  });
});

describe("createLarkEventDispatcher", () => {
  it("creates a dispatcher", () => {
    const onMessage = vi.fn();
    const dispatcher = createLarkEventDispatcher({
      account: mockAccount,
      onMessage,
    });
    expect(dispatcher).toBeDefined();
  });
});

describe("handleLarkWebhookRequest", () => {
  it("ignores non-matching paths", async () => {
    const onMessage = vi.fn();
    const dispatcher = createLarkEventDispatcher({ account: mockAccount, onMessage });
    
    const result = await handleLarkWebhookRequest(
      dispatcher,
      { method: "POST", url: "/other/path", headers: {} },
      DEFAULT_WEBHOOK_PATH
    );
    expect(result).toBeNull();
  });

  it("rejects non-POST methods", async () => {
    const onMessage = vi.fn();
    const dispatcher = createLarkEventDispatcher({ account: mockAccount, onMessage });
    
    const result = await handleLarkWebhookRequest(
      dispatcher,
      { method: "GET", url: DEFAULT_WEBHOOK_PATH, headers: {} },
      DEFAULT_WEBHOOK_PATH
    );
    expect(result?.status).toBe(405);
  });

  it("handles URL verification challenge", async () => {
    const onMessage = vi.fn();
    const dispatcher = createLarkEventDispatcher({ account: mockAccount, onMessage });
    
    const result = await handleLarkWebhookRequest(
      dispatcher,
      {
        method: "POST",
        url: DEFAULT_WEBHOOK_PATH,
        headers: {},
        body: {
          type: "url_verification",
          challenge: "test_challenge_abc",
          token: "test_token_123",
        },
      },
      DEFAULT_WEBHOOK_PATH
    );
    
    expect(result?.status).toBe(200);
    expect(result?.body).toHaveProperty("challenge", "test_challenge_abc");
  });

  it("parses JSON string body", async () => {
    const onMessage = vi.fn();
    const dispatcher = createLarkEventDispatcher({ account: mockAccount, onMessage });
    
    const result = await handleLarkWebhookRequest(
      dispatcher,
      {
        method: "POST",
        url: DEFAULT_WEBHOOK_PATH,
        headers: {},
        body: JSON.stringify({
          type: "url_verification",
          challenge: "string_body_test",
          token: "test_token_123",
        }),
      },
      DEFAULT_WEBHOOK_PATH
    );
    
    expect(result?.status).toBe(200);
    expect(result?.body).toHaveProperty("challenge", "string_body_test");
  });
});
