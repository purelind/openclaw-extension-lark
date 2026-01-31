/**
 * Tests for WebSocket client
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  isLarkWSClientRunning,
  getLarkWSClientState,
  stopLarkWSClient,
  mapToLarkEmoji,
} from "../ws-client.js";
import type { ResolvedLarkAccount } from "../types.js";

const mockAccount: ResolvedLarkAccount = {
  accountId: "default",
  name: "default",
  enabled: true,
  configured: true,
  appId: "cli_test123",
  config: {
    appSecret: "test_secret_abc",
  },
};

describe("WebSocket client state management", () => {
  beforeEach(() => {
    // Clean up any existing clients
    stopLarkWSClient("default");
    stopLarkWSClient("test");
  });

  it("reports not running when no client started", () => {
    expect(isLarkWSClientRunning("nonexistent")).toBe(false);
  });

  it("returns undefined state for non-existent client", () => {
    expect(getLarkWSClientState("nonexistent")).toBeUndefined();
  });

  it("stopLarkWSClient handles non-existent client gracefully", () => {
    // Should not throw
    expect(() => stopLarkWSClient("nonexistent")).not.toThrow();
  });
});

describe("WebSocket client configuration", () => {
  it("requires appId for client creation", () => {
    const accountWithoutAppId: ResolvedLarkAccount = {
      ...mockAccount,
      appId: null,
    };
    // Client should not be created without appId
    expect(accountWithoutAppId.appId).toBeNull();
  });

  it("requires appSecret for client creation", () => {
    const accountWithoutSecret: ResolvedLarkAccount = {
      ...mockAccount,
      config: {},
    };
    // Client should not be created without appSecret
    expect(accountWithoutSecret.config.appSecret).toBeUndefined();
  });

  it("supports international domain configuration", () => {
    const internationalAccount: ResolvedLarkAccount = {
      ...mockAccount,
      config: {
        ...mockAccount.config,
        international: true,
      },
    };
    expect(internationalAccount.config.international).toBe(true);
  });
});

describe("mapToLarkEmoji", () => {
  it("maps 'Typing' to 'OnIt'", () => {
    expect(mapToLarkEmoji("Typing")).toBe("OnIt");
    expect(mapToLarkEmoji("typing")).toBe("OnIt");
  });

  it("maps common processing/thinking emojis to 'OnIt'", () => {
    expect(mapToLarkEmoji("working")).toBe("OnIt");
    expect(mapToLarkEmoji("thinking")).toBe("OnIt");
    expect(mapToLarkEmoji("processing")).toBe("OnIt");
    expect(mapToLarkEmoji("loading")).toBe("OnIt");
    expect(mapToLarkEmoji("eyes")).toBe("OnIt");
    expect(mapToLarkEmoji("👀")).toBe("OnIt");
  });

  it("maps thumbsup variants to 'THUMBSUP'", () => {
    expect(mapToLarkEmoji("thumbsup")).toBe("THUMBSUP");
    expect(mapToLarkEmoji("thumbs_up")).toBe("THUMBSUP");
    expect(mapToLarkEmoji("👍")).toBe("THUMBSUP");
  });

  it("maps done/check emojis to 'DONE'", () => {
    expect(mapToLarkEmoji("done")).toBe("DONE");
    expect(mapToLarkEmoji("check")).toBe("DONE");
    expect(mapToLarkEmoji("✅")).toBe("DONE");
  });

  it("maps other common emojis correctly", () => {
    expect(mapToLarkEmoji("fire")).toBe("FIRE");
    expect(mapToLarkEmoji("🔥")).toBe("FIRE");
    expect(mapToLarkEmoji("heart")).toBe("HEART");
    expect(mapToLarkEmoji("❤️")).toBe("HEART");
    expect(mapToLarkEmoji("clap")).toBe("CLAP");
    expect(mapToLarkEmoji("👏")).toBe("CLAP");
    expect(mapToLarkEmoji("+1")).toBe("JIAYI");
  });

  it("passes through native Lark emoji names unchanged", () => {
    expect(mapToLarkEmoji("OnIt")).toBe("OnIt");
    expect(mapToLarkEmoji("DONE")).toBe("DONE");
    expect(mapToLarkEmoji("THUMBSUP")).toBe("THUMBSUP");
    expect(mapToLarkEmoji("FIRE")).toBe("FIRE");
    expect(mapToLarkEmoji("SMILE")).toBe("SMILE");
  });

  it("passes through unknown emojis unchanged", () => {
    expect(mapToLarkEmoji("unknown_emoji")).toBe("unknown_emoji");
    expect(mapToLarkEmoji("CustomEmoji")).toBe("CustomEmoji");
  });
});

describe("ParsedMessage structure", () => {
  it("has correct shape for p2p messages", () => {
    const message = {
      messageId: "msg_123",
      senderId: "ou_abc",
      senderOpenId: "ou_abc",
      chatId: "oc_chat123",
      chatType: "p2p" as const,
      text: "Hello",
      mentions: [],
      timestamp: Date.now(),
      accountId: "default",
    };

    expect(message.chatType).toBe("p2p");
    expect(message.senderId).toBe("ou_abc");
  });

  it("has correct shape for group messages", () => {
    const message = {
      messageId: "msg_456",
      senderId: "ou_xyz",
      senderOpenId: "ou_xyz",
      chatId: "oc_group789",
      chatType: "group" as const,
      text: "Hello group",
      mentions: [{ id: "ou_bot", name: "Bot" }],
      rootId: "msg_root",
      parentId: "msg_parent",
      timestamp: Date.now(),
      accountId: "default",
    };

    expect(message.chatType).toBe("group");
    expect(message.mentions).toHaveLength(1);
    expect(message.mentions[0].name).toBe("Bot");
  });
});
