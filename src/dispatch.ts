/**
 * Message dispatch helper - bridges Lark messages to OpenClaw's agent pipeline
 * 
 * Uses OpenClaw's internal dispatch function. This is a workaround since
 * the plugin runtime doesn't expose dispatchInboundMessage directly.
 */

import type { ResolvedLarkAccount, ParsedMessage } from "./types.js";

// Dynamically import OpenClaw's internal modules
// This works because the plugin runs in the same Node.js process
let dispatchInboundMessage: ((params: Record<string, unknown>) => Promise<{ queuedFinal: boolean }>) | null = null;
let finalizeInboundContext: ((ctx: Record<string, unknown>) => Record<string, unknown>) | null = null;
let createReplyDispatcherWithTyping: ((opts: Record<string, unknown>) => Record<string, unknown>) | null = null;
let resolveAgentRoute: ((opts: Record<string, unknown>) => { sessionKey: string; agentId: string; accountId: string }) | null = null;
let formatInboundEnvelope: ((opts: Record<string, unknown>) => string) | null = null;

async function ensureImports(): Promise<boolean> {
  if (dispatchInboundMessage) return true;
  
  try {
    const dispatchModule = await import("openclaw/dist/auto-reply/dispatch.js");
    dispatchInboundMessage = dispatchModule.dispatchInboundMessage;
    
    const contextModule = await import("openclaw/dist/auto-reply/reply/inbound-context.js");
    finalizeInboundContext = contextModule.finalizeInboundContext;
    
    const dispatcherModule = await import("openclaw/dist/auto-reply/reply/reply-dispatcher.js");
    createReplyDispatcherWithTyping = dispatcherModule.createReplyDispatcherWithTyping;
    
    const routingModule = await import("openclaw/dist/routing/resolve-route.js");
    resolveAgentRoute = routingModule.resolveAgentRoute;
    
    const envelopeModule = await import("openclaw/dist/auto-reply/envelope.js");
    formatInboundEnvelope = envelopeModule.formatInboundEnvelope;
    
    return true;
  } catch (err) {
    console.error("[lark] Failed to import OpenClaw dispatch modules:", err);
    return false;
  }
}

export interface DispatchOptions {
  account: ResolvedLarkAccount;
  message: ParsedMessage;
  cfg: Record<string, unknown>;
  sendReply: (to: string, text: string) => Promise<void>;
  logger?: { info: (msg: string) => void; error: (msg: string) => void };
}

/**
 * Dispatch a Lark message to the OpenClaw agent pipeline
 */
export async function dispatchLarkMessage(opts: DispatchOptions): Promise<boolean> {
  const { account, message, cfg, sendReply, logger } = opts;
  
  if (!await ensureImports()) {
    logger?.error(`[${account.accountId}] Cannot dispatch: failed to import OpenClaw modules`);
    return false;
  }
  
  try {
    // Resolve routing
    const chatType = message.chatType === "p2p" ? "direct" : "group";
    const peerId = chatType === "direct" ? message.senderId : message.chatId;
    
    const route = resolveAgentRoute!({
      cfg,
      channel: "lark",
      accountId: account.accountId,
      peer: {
        kind: chatType === "direct" ? "dm" : "group",
        id: peerId,
      },
    });
    
    // Format the inbound message
    const senderLabel = message.senderId;
    const body = formatInboundEnvelope!({
      channel: "Lark",
      from: senderLabel,
      timestamp: message.timestamp,
      body: message.text,
      chatType,
      sender: { id: message.senderId },
    });
    
    // Build the context
    const ctx = finalizeInboundContext!({
      Body: body,
      RawBody: message.text,
      CommandBody: message.text,
      BodyForCommands: message.text,
      From: message.senderId,
      To: message.chatId,
      SessionKey: route.sessionKey,
      AccountId: account.accountId,
      ChatType: chatType,
      ConversationLabel: senderLabel,
      SenderId: message.senderId,
      Provider: "lark",
      Surface: "lark",
      MessageSid: message.messageId,
      Timestamp: message.timestamp,
      CommandAuthorized: true,
      // For replies
      OriginatingChannel: "lark",
      OriginatingTo: message.chatType === "p2p" ? message.senderId : message.chatId,
    });
    
    // Create a reply dispatcher
    const dispatcher = createReplyDispatcherWithTyping!({
      log: logger?.info,
      sendText: async (text: string) => {
        const to = message.chatType === "p2p" ? message.senderId : message.chatId;
        await sendReply(to, text);
      },
      sendTyping: async () => {
        // Lark doesn't have typing indicators via API
      },
      stopTyping: async () => {},
    });
    
    // Dispatch the message
    const result = await dispatchInboundMessage!({
      ctx,
      cfg,
      dispatcher,
      channel: "lark",
      accountId: account.accountId,
    });
    
    logger?.info(`[${account.accountId}] Dispatched message: queued=${result.queuedFinal}`);
    return result.queuedFinal;
    
  } catch (err) {
    logger?.error(`[${account.accountId}] Dispatch error: ${String(err)}`);
    return false;
  }
}
