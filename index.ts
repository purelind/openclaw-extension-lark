/**
 * OpenClaw Lark/Feishu Channel Plugin
 *
 * Provides messaging integration with Lark (飞书) via the Bot API.
 */

import { larkPlugin } from "./src/channel.js";
import { handleLarkWebhook, setLarkRuntime } from "./src/webhook.js";
import { resolveLarkAccount } from "./src/accounts.js";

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
    // Store runtime reference for webhook handling
    setLarkRuntime(api.runtime);

    // Register the channel
    api.registerChannel({ plugin: larkPlugin });

    // Register HTTP handler for webhooks
    api.registerHttpHandler(async (req, res, next) => {
      const result = await handleLarkWebhook(
        {
          method: req.method ?? "GET",
          url: req.url ?? "/",
          headers: req.headers as Record<string, string | string[] | undefined>,
          body: req.body,
        },
        {
          config: api.config,
          resolveAccount: (accountId) =>
            resolveLarkAccount({ cfg: api.config, accountId }),
          onMessage: async (message) => {
            // Route message through OpenClaw's message pipeline
            await api.runtime?.handleInboundMessage?.({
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
        }
      );

      if (result) {
        res.status(result.status);
        if (result.headers) {
          for (const [key, value] of Object.entries(result.headers)) {
            res.setHeader(key, value);
          }
        }
        if (result.body) {
          res.json(result.body);
        } else {
          res.end();
        }
        return;
      }

      // Not our request, pass to next handler
      next?.();
    });

    api.logger?.info("[lark] Plugin registered");
  },
};

// TypeScript type for the plugin API (minimal definition)
interface OpenClawPluginApi {
  config: Record<string, unknown>;
  runtime?: {
    handleInboundMessage?: (msg: Record<string, unknown>) => Promise<void>;
  };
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
