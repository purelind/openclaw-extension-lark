/**
 * Lark WebSocket client for long connection mode
 * 
 * Uses the official SDK's WSClient for receiving events without
 * needing a public webhook URL.
 */

import * as lark from "@larksuiteoapi/node-sdk";
import type { ResolvedLarkAccount, ParsedMessage } from "./types.js";
import { addLarkReaction } from "./send.js";

/**
 * Message handler callback type
 */
export type MessageHandler = (message: ParsedMessage) => Promise<void>;

/**
 * WebSocket client state
 */
interface WSClientState {
  client: lark.WSClient;
  running: boolean;
  startedAt: number | null;
}

// Store active WebSocket clients by account
const wsClients = new Map<string, WSClientState>();

// Map common emoji names to Lark equivalents
// Lark supported: THUMBSUP, SURPRISED, FIRE, CLAP, LAUGH, OK, HEART, JIAYI, FACEPALM, SMILE, DONE, OnIt
// OnIt = 🌀 正在处理 (loading animation) - used for ack reaction
const EMOJI_MAP: Record<string, string> = {
  // Discord/common names -> Lark names
  "typing": "OnIt",
  "Typing": "OnIt",
  "working": "OnIt",
  "thinking": "OnIt",
  "processing": "OnIt",
  "loading": "OnIt",
  "eyes": "OnIt",
  "👀": "OnIt",
  "👍": "THUMBSUP",
  "thumbsup": "THUMBSUP",
  "thumbs_up": "THUMBSUP",
  "+1": "JIAYI",
  "fire": "FIRE",
  "🔥": "FIRE",
  "heart": "HEART",
  "❤️": "HEART",
  "clap": "CLAP",
  "👏": "CLAP",
  "ok": "OK",
  "👌": "OK",
  "smile": "SMILE",
  "😊": "SMILE",
  "laugh": "LAUGH",
  "😂": "LAUGH",
  "done": "DONE",
  "check": "DONE",
  "✅": "DONE",
};

export function mapToLarkEmoji(emoji: string): string {
  return EMOJI_MAP[emoji] ?? EMOJI_MAP[emoji.toLowerCase()] ?? emoji;
}

// Message ID deduplication cache (TTL: 5 minutes)
const processedMessages = new Map<string, number>();
const MESSAGE_DEDUPE_TTL_MS = 5 * 60 * 1000;

function shouldProcessMessage(messageId: string): boolean {
  const now = Date.now();
  
  // Clean up old entries
  for (const [id, timestamp] of processedMessages) {
    if (now - timestamp > MESSAGE_DEDUPE_TTL_MS) {
      processedMessages.delete(id);
    }
  }
  
  // Check if already processed
  if (processedMessages.has(messageId)) {
    return false;
  }
  
  // Mark as processed
  processedMessages.set(messageId, now);
  return true;
}

/**
 * Start a WebSocket client for the given account
 */
export function startLarkWSClient(opts: {
  account: ResolvedLarkAccount;
  apiClient: lark.Client;
  onMessage: MessageHandler;
  logger?: { info: (msg: string) => void; error: (msg: string) => void };
  ackReaction?: string;
}): () => void {
  const { account, apiClient, onMessage, logger, ackReaction = "OnIt" } = opts;
  const { appId, config } = account;
  const appSecret = config.appSecret;

  if (!appId || !appSecret) {
    logger?.error(`[${account.accountId}] Cannot start WS client: missing appId or appSecret`);
    return () => {};
  }

  // Stop existing client if any
  stopLarkWSClient(account.accountId);

  // Create event dispatcher
  const eventDispatcher = new lark.EventDispatcher({}).register({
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

      // Deduplicate messages (Lark may send duplicate events)
      if (!shouldProcessMessage(parsed.messageId)) {
        logger?.info(`[${account.accountId}] Skipping duplicate message: ${parsed.messageId}`);
        return;
      }

      logger?.info(`[${account.accountId}] Received message from ${parsed.senderId}: ${text.substring(0, 50)}...`);

      // Add thinking reaction to user's message to show we're processing
      // This will be removed after reply is sent (handled in channel.ts)
      // Map emoji name to Lark equivalent (e.g., "Typing" -> "OnIt")
      const larkEmoji = mapToLarkEmoji(ackReaction);
      try {
        const result = await addLarkReaction(parsed.messageId, larkEmoji, account);
        if (result.ok) {
          // Store reaction ID for later removal
          (parsed as any)._ackReactionId = result.reactionId;
        } else {
          logger?.error?.(`[${account.accountId}] Failed to add ack reaction: ${result.error}`);
        }
      } catch (err) {
        logger?.error?.(`[${account.accountId}] Reaction error: ${String(err)}`);
      }

      await onMessage(parsed);
    },
  });

  // Create WebSocket client
  const wsClient = new lark.WSClient({
    appId,
    appSecret,
    domain: config.international ? lark.Domain.Lark : lark.Domain.Feishu,
    loggerLevel: lark.LoggerLevel.warn,
  });

  // Start the client
  wsClient.start({ eventDispatcher });

  logger?.info(`[${account.accountId}] WebSocket client started`);

  // Store the client
  wsClients.set(account.accountId, {
    client: wsClient,
    running: true,
    startedAt: Date.now(),
  });

  // Return cleanup function
  return () => {
    stopLarkWSClient(account.accountId);
    logger?.info(`[${account.accountId}] WebSocket client stopped`);
  };
}

/**
 * Stop a WebSocket client for the given account
 */
export function stopLarkWSClient(accountId: string): void {
  const state = wsClients.get(accountId);
  if (state) {
    // The SDK doesn't expose a stop method, but we can remove our reference
    // The client will be garbage collected
    state.running = false;
    wsClients.delete(accountId);
  }
}

/**
 * Check if a WebSocket client is running for the given account
 */
export function isLarkWSClientRunning(accountId: string): boolean {
  const state = wsClients.get(accountId);
  return state?.running ?? false;
}

/**
 * Get the WebSocket client state for the given account
 */
export function getLarkWSClientState(accountId: string): WSClientState | undefined {
  return wsClients.get(accountId);
}
