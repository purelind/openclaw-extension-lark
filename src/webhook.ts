/**
 * Lark webhook handling using official SDK EventDispatcher
 */

import * as lark from "@larksuiteoapi/node-sdk";
import type { ResolvedLarkAccount, ParsedMessage } from "./types.js";

/** Default webhook path */
export const DEFAULT_WEBHOOK_PATH = "/webhook/lark";

/**
 * Get the configured webhook path
 */
export function resolveWebhookPath(account: ResolvedLarkAccount): string {
  return account.config.webhookPath ?? DEFAULT_WEBHOOK_PATH;
}

/**
 * Message handler callback type
 */
export type MessageHandler = (message: ParsedMessage) => Promise<void>;

/**
 * Create an event dispatcher configured for message handling
 */
export function createLarkEventDispatcher(opts: {
  account: ResolvedLarkAccount;
  onMessage: MessageHandler;
}): lark.EventDispatcher {
  const { account, onMessage } = opts;

  const dispatcher = new lark.EventDispatcher({
    encryptKey: account.config.encryptKey,
    verificationToken: account.config.verificationToken,
    loggerLevel: lark.LoggerLevel.warn,
  });

  // Register message receive event handler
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
        // Failed to parse content
      }

      // Build parsed message
      const parsed: ParsedMessage = {
        messageId: message.message_id,
        senderId: sender.sender_id?.open_id ?? "",
        senderOpenId: sender.sender_id?.open_id ?? "",
        chatId: message.chat_id,
        chatType: message.chat_type as "p2p" | "group",
        text,
        mentions:
          message.mentions?.map((m) => ({
            id: m.id?.open_id ?? "",
            name: m.name ?? "",
          })) ?? [],
        rootId: message.root_id,
        parentId: message.parent_id,
        timestamp: parseInt(message.create_time, 10),
        accountId: account.accountId,
      };

      await onMessage(parsed);
    },
  });

  return dispatcher;
}

/**
 * URL verification event type
 */
interface UrlVerificationEvent {
  type: "url_verification";
  challenge: string;
  token: string;
}

/**
 * Check if event is URL verification
 */
function isUrlVerification(data: unknown): data is UrlVerificationEvent {
  return (
    typeof data === "object" &&
    data !== null &&
    "type" in data &&
    (data as { type: unknown }).type === "url_verification"
  );
}

/**
 * Handle HTTP request with the event dispatcher
 * Returns response object or null if not handled
 */
export async function handleLarkWebhookRequest(
  dispatcher: lark.EventDispatcher,
  req: {
    method: string;
    url: string;
    headers: Record<string, string | string[] | undefined>;
    body?: unknown;
  },
  webhookPath: string
): Promise<{ status: number; body?: unknown } | null> {
  // Check if this is our webhook path
  const url = new URL(req.url, "http://localhost");
  if (!url.pathname.startsWith(webhookPath)) {
    return null;
  }

  if (req.method !== "POST") {
    return { status: 405, body: { error: "Method not allowed" } };
  }

  try {
    // Parse event data
    const eventData = typeof req.body === "string" 
      ? JSON.parse(req.body) 
      : req.body;

    // Handle URL verification challenge directly
    // The SDK's autoChallenge is for adapters, we handle it manually here
    if (isUrlVerification(eventData)) {
      return {
        status: 200,
        body: { challenge: eventData.challenge },
      };
    }

    // Add headers to the event data (needed for verification)
    const eventWithHeaders = Object.assign(
      Object.create({ headers: req.headers }),
      eventData
    );

    // Invoke the dispatcher for other events
    const result = await dispatcher.invoke(eventWithHeaders);

    return {
      status: 200,
      body: result ?? { ok: true },
    };
  } catch (error) {
    console.error("[lark] Webhook error:", error);
    return {
      status: 500,
      body: { error: error instanceof Error ? error.message : "Internal error" },
    };
  }
}

// Re-export adapters from the SDK for convenience
export const adaptExpress = lark.adaptExpress;
export const adaptKoa = lark.adaptKoa;
export const adaptKoaRouter = lark.adaptKoaRouter;
export const adaptDefault = lark.adaptDefault;
