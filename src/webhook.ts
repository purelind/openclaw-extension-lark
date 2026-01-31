/**
 * Lark webhook handling
 */

import type {
  LarkEvent,
  LarkMessageEvent,
  LarkUrlVerificationEvent,
  ResolvedLarkAccount,
} from "./types.js";

// Will be set by the plugin runtime
let pluginRuntime: unknown = null;

export function setLarkRuntime(runtime: unknown): void {
  pluginRuntime = runtime;
}

export function getLarkRuntime(): unknown {
  return pluginRuntime;
}

interface WebhookRequest {
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  body?: string | Record<string, unknown>;
}

interface WebhookResponse {
  status: number;
  headers?: Record<string, string>;
  body?: string | Record<string, unknown>;
}

interface WebhookContext {
  config: unknown;
  resolveAccount: (accountId?: string) => ResolvedLarkAccount;
  onMessage?: (event: ParsedMessage) => Promise<void>;
}

export interface ParsedMessage {
  messageId: string;
  senderId: string;
  senderOpenId: string;
  chatId: string;
  chatType: "p2p" | "group";
  text: string;
  mentions: Array<{ id: string; name: string }>;
  rootId?: string;
  parentId?: string;
  timestamp: number;
  accountId: string;
}

/**
 * Default webhook path
 */
export const DEFAULT_WEBHOOK_PATH = "/webhook/lark";

/**
 * Get the configured webhook path
 */
export function resolveWebhookPath(account: ResolvedLarkAccount): string {
  return account.config.webhookPath ?? DEFAULT_WEBHOOK_PATH;
}

/**
 * Handle incoming Lark webhook requests
 */
export async function handleLarkWebhook(
  req: WebhookRequest,
  ctx: WebhookContext
): Promise<WebhookResponse | null> {
  // Check if this is a Lark webhook request
  const url = new URL(req.url, "http://localhost");
  const account = ctx.resolveAccount();
  const webhookPath = resolveWebhookPath(account);

  if (!url.pathname.startsWith(webhookPath)) {
    return null; // Not for us
  }

  if (req.method !== "POST") {
    return { status: 405, body: { error: "Method not allowed" } };
  }

  // Parse the body
  let event: LarkEvent | LarkUrlVerificationEvent;
  try {
    if (typeof req.body === "string") {
      event = JSON.parse(req.body);
    } else if (req.body && typeof req.body === "object") {
      event = req.body as LarkEvent | LarkUrlVerificationEvent;
    } else {
      return { status: 400, body: { error: "Missing body" } };
    }
  } catch {
    return { status: 400, body: { error: "Invalid JSON" } };
  }

  // Handle URL verification challenge
  if (isUrlVerification(event)) {
    return handleUrlVerification(event, account);
  }

  // Handle message events
  if (isLarkEvent(event)) {
    return handleEventV2(event, ctx);
  }

  return { status: 200, body: { ok: true } };
}

/**
 * Type guard for URL verification event
 */
function isUrlVerification(
  event: unknown
): event is LarkUrlVerificationEvent {
  return (
    typeof event === "object" &&
    event !== null &&
    "type" in event &&
    (event as { type: unknown }).type === "url_verification"
  );
}

/**
 * Type guard for v2 event
 */
function isLarkEvent(event: unknown): event is LarkEvent {
  return (
    typeof event === "object" &&
    event !== null &&
    "schema" in event &&
    "header" in event
  );
}

/**
 * Handle URL verification challenge
 */
function handleUrlVerification(
  event: LarkUrlVerificationEvent,
  account: ResolvedLarkAccount
): WebhookResponse {
  // Verify token if configured
  if (account.config.verificationToken) {
    if (event.token !== account.config.verificationToken) {
      return { status: 403, body: { error: "Invalid verification token" } };
    }
  }

  // Return the challenge
  return {
    status: 200,
    headers: { "Content-Type": "application/json" },
    body: { challenge: event.challenge },
  };
}

/**
 * Handle v2.0 event schema
 */
async function handleEventV2(
  event: LarkEvent,
  ctx: WebhookContext
): Promise<WebhookResponse> {
  const { header } = event;

  // Verify token
  const account = ctx.resolveAccount();
  if (account.config.verificationToken) {
    if (header.token !== account.config.verificationToken) {
      return { status: 403, body: { error: "Invalid token" } };
    }
  }

  // Handle different event types
  if (header.event_type === "im.message.receive_v1") {
    const messageEvent = event.event as LarkMessageEvent;
    await handleMessageEvent(messageEvent, ctx, account);
  }

  return { status: 200, body: { ok: true } };
}

/**
 * Handle incoming message event
 */
async function handleMessageEvent(
  event: LarkMessageEvent,
  ctx: WebhookContext,
  account: ResolvedLarkAccount
): Promise<void> {
  const { sender, message } = event;

  // Parse message content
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
    senderId: sender.sender_id.open_id,
    senderOpenId: sender.sender_id.open_id,
    chatId: message.chat_id,
    chatType: message.chat_type,
    text,
    mentions:
      message.mentions?.map((m) => ({
        id: m.id.open_id,
        name: m.name,
      })) ?? [],
    rootId: message.root_id,
    parentId: message.parent_id,
    timestamp: parseInt(message.create_time, 10),
    accountId: account.accountId,
  };

  // Forward to message handler
  if (ctx.onMessage) {
    await ctx.onMessage(parsed);
  }
}
