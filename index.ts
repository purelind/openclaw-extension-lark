/**
 * OpenClaw Lark/Feishu Channel Plugin
 *
 * Provides messaging integration with Lark (飞书) via WebSocket long connection.
 * No public URL required - works behind firewalls and NAT.
 */

import * as lark from "@larksuiteoapi/node-sdk";
import { larkPlugin } from "./src/channel.js";
import { resolveLarkAccount, listLarkAccountIds } from "./src/accounts.js";
import { getLarkClient } from "./src/client.js";
import { startLarkWSClient, stopLarkWSClient } from "./src/ws-client.js";

// Store runtime reference
let pluginRuntime: OpenClawPluginRuntime | undefined;

// Store cleanup functions by account
const cleanupFunctions = new Map<string, () => void>();

// Plugin manifest
const plugin = {
  id: "lark",
  name: "Lark/飞书",
  description: "Lark/Feishu channel plugin for OpenClaw (WebSocket mode)",
  configSchema: {
    type: "object",
    additionalProperties: false,
    properties: {},
  },

  /**
   * Register the plugin with OpenClaw
   */
  register(api: OpenClawPluginApi) {
    pluginRuntime = api.runtime;

    // Register the channel
    api.registerChannel({ plugin: larkPlugin });

    api.logger?.info("[lark] Plugin registered (WebSocket mode)");
  },

  /**
   * Start the plugin - called when gateway starts
   */
  async start(api: OpenClawPluginApi) {
    const accountIds = listLarkAccountIds(api.config);

    for (const accountId of accountIds) {
      const account = resolveLarkAccount({ cfg: api.config, accountId });

      if (!account.enabled || !account.configured) {
        api.logger?.info(`[lark] Account ${accountId} skipped (disabled or not configured)`);
        continue;
      }

      const apiClient = getLarkClient(account);
      if (!apiClient) {
        api.logger?.error(`[lark] Account ${accountId}: missing credentials`);
        continue;
      }

      // Start WebSocket client
      const cleanup = startLarkWSClient({
        account,
        apiClient,
        onMessage: async (message) => {
          await pluginRuntime?.handleInboundMessage?.({
            channel: "lark",
            accountId: message.accountId,
            senderId: message.senderId,
            chatId: message.chatId,
            chatType: message.chatType === "p2p" ? "direct" : "group",
            text: message.text,
            messageId: message.messageId,
            replyToId: message.parentId,
            timestamp: message.timestamp,
            mentions: message.mentions,
          });
        },
        logger: api.logger,
      });

      cleanupFunctions.set(accountId, cleanup);
      api.logger?.info(`[lark] Account ${accountId} started (WebSocket)`);
    }
  },

  /**
   * Stop the plugin - called when gateway stops
   */
  async stop(api: OpenClawPluginApi) {
    for (const [accountId, cleanup] of cleanupFunctions) {
      cleanup();
      api.logger?.info(`[lark] Account ${accountId} stopped`);
    }
    cleanupFunctions.clear();
  },
};

// TypeScript types for the plugin API
interface OpenClawPluginRuntime {
  handleInboundMessage?: (msg: Record<string, unknown>) => Promise<void>;
}

interface OpenClawPluginApi {
  config: Record<string, unknown>;
  runtime?: OpenClawPluginRuntime;
  logger?: {
    info: (msg: string) => void;
    error: (msg: string) => void;
  };
  registerChannel: (opts: { plugin: unknown }) => void;
}

export default plugin;
