/**
 * OpenClaw Lark/Feishu Channel Plugin
 *
 * Provides messaging integration with Lark (飞书) via the official SDK.
 */

import * as lark from "@larksuiteoapi/node-sdk";
import { larkPlugin } from "./src/channel.js";
import { handleLarkWebhookRequest, resolveWebhookPath } from "./src/webhook.js";
import { resolveLarkAccount } from "./src/accounts.js";

// Store runtime reference
let pluginRuntime: OpenClawPluginRuntime | undefined;

// Store dispatchers by account
const dispatchers = new Map<string, lark.EventDispatcher>();

// Plugin manifest
const plugin = {
  id: "lark",
  name: "Lark/飞书",
  description: "Lark/Feishu channel plugin for OpenClaw",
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

    // Register HTTP handler for webhooks
    api.registerHttpHandler(async (req, res, next) => {
      // Find the appropriate account/dispatcher
      const accounts = larkPlugin.config.listAccountIds(api.config);
      
      for (const accountId of accounts) {
        const account = resolveLarkAccount({ cfg: api.config, accountId });
        if (!account.enabled) continue;

        const webhookPath = resolveWebhookPath(account);
        const url = new URL(req.url ?? "/", "http://localhost");
        
        if (!url.pathname.startsWith(webhookPath)) continue;

        // Get or create dispatcher for this account
        let dispatcher = dispatchers.get(accountId);
        if (!dispatcher) {
          dispatcher = new lark.EventDispatcher({
            encryptKey: account.config.encryptKey,
            verificationToken: account.config.verificationToken,
            loggerLevel: lark.LoggerLevel.warn,
          });

          // Register message handler
          dispatcher.register({
            "im.message.receive_v1": async (data) => {
              const sender = data.sender;
              const message = data.message;

              // Parse text content
              let text = "";
              try {
                if (message.message_type === "text") {
                  const content = JSON.parse(message.content);
                  text = content.text ?? "";
                }
              } catch {
                // Failed to parse
              }

              // Route through OpenClaw pipeline
              await pluginRuntime?.handleInboundMessage?.({
                channel: "lark",
                accountId: account.accountId,
                senderId: sender.sender_id?.open_id ?? "",
                chatId: message.chat_id,
                chatType: message.chat_type === "p2p" ? "direct" : "group",
                text,
                messageId: message.message_id,
                replyToId: message.parent_id,
                timestamp: parseInt(message.create_time, 10),
                mentions: message.mentions?.map((m) => ({
                  id: m.id?.open_id ?? "",
                  name: m.name ?? "",
                })) ?? [],
              });
            },
          });

          dispatchers.set(accountId, dispatcher);
        }

        // Handle the webhook
        const result = await handleLarkWebhookRequest(
          dispatcher,
          {
            method: req.method ?? "GET",
            url: req.url ?? "/",
            headers: req.headers as Record<string, string | string[] | undefined>,
            body: req.body,
          },
          webhookPath
        );

        if (result) {
          res.status(result.status);
          if (result.body) {
            res.json(result.body);
          } else {
            res.end();
          }
          return;
        }
      }

      // Not handled, pass to next
      next?.();
    });

    api.logger?.info("[lark] Plugin registered with official SDK");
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
  registerHttpHandler: (
    handler: (
      req: { method?: string; url?: string; headers: unknown; body?: unknown },
      res: {
        status: (code: number) => void;
        setHeader: (key: string, value: string) => void;
        json: (body: unknown) => void;
        end: () => void;
      },
      next?: () => void
    ) => Promise<void>
  ) => void;
}

export default plugin;
