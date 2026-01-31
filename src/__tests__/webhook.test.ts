/**
 * Tests for webhook handling
 */

import { describe, it, expect, vi } from "vitest";
import { handleLarkWebhook, DEFAULT_WEBHOOK_PATH, type ParsedMessage } from "../webhook.js";
import type { ResolvedLarkAccount } from "../types.js";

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

const createContext = (onMessage?: (msg: ParsedMessage) => Promise<void>) => ({
  config: {},
  resolveAccount: () => mockAccount,
  onMessage,
});

describe("handleLarkWebhook", () => {
  it("ignores non-matching paths", async () => {
    const result = await handleLarkWebhook(
      { method: "POST", url: "/other/path", headers: {} },
      createContext()
    );
    expect(result).toBeNull();
  });

  it("rejects non-POST methods", async () => {
    const result = await handleLarkWebhook(
      { method: "GET", url: DEFAULT_WEBHOOK_PATH, headers: {} },
      createContext()
    );
    expect(result?.status).toBe(405);
  });

  it("handles URL verification challenge", async () => {
    const result = await handleLarkWebhook(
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
      createContext()
    );
    expect(result?.status).toBe(200);
    expect(result?.body).toEqual({ challenge: "test_challenge_abc" });
  });

  it("rejects invalid verification token", async () => {
    const result = await handleLarkWebhook(
      {
        method: "POST",
        url: DEFAULT_WEBHOOK_PATH,
        headers: {},
        body: {
          type: "url_verification",
          challenge: "test_challenge",
          token: "wrong_token",
        },
      },
      createContext()
    );
    expect(result?.status).toBe(403);
  });

  it("handles message event", async () => {
    const onMessage = vi.fn().mockResolvedValue(undefined);
    
    const event = {
      schema: "2.0",
      header: {
        event_id: "evt_123",
        event_type: "im.message.receive_v1",
        create_time: "1234567890",
        token: "test_token_123",
        app_id: "cli_test",
        tenant_key: "tenant_123",
      },
      event: {
        sender: {
          sender_id: {
            open_id: "ou_sender123",
          },
          sender_type: "user",
        },
        message: {
          message_id: "msg_12345",
          chat_id: "oc_chat123",
          chat_type: "p2p",
          message_type: "text",
          content: JSON.stringify({ text: "Hello from Lark!" }),
          create_time: "1234567890",
        },
      },
    };

    const result = await handleLarkWebhook(
      {
        method: "POST",
        url: DEFAULT_WEBHOOK_PATH,
        headers: {},
        body: event,
      },
      createContext(onMessage)
    );

    expect(result?.status).toBe(200);
    expect(onMessage).toHaveBeenCalledOnce();
    
    const parsedMsg = onMessage.mock.calls[0][0];
    expect(parsedMsg.messageId).toBe("msg_12345");
    expect(parsedMsg.senderId).toBe("ou_sender123");
    expect(parsedMsg.chatId).toBe("oc_chat123");
    expect(parsedMsg.text).toBe("Hello from Lark!");
  });

  it("parses JSON string body", async () => {
    const result = await handleLarkWebhook(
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
      createContext()
    );
    expect(result?.status).toBe(200);
    expect(result?.body).toEqual({ challenge: "string_body_test" });
  });
});
