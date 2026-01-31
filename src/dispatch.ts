/**
 * Message dispatch helper - bridges Lark messages to OpenClaw's agent pipeline
 * 
 * Uses the plugin runtime's exposed APIs instead of internal imports.
 */

import type { ResolvedLarkAccount, ParsedMessage } from "./types.js";
import { getRuntime } from "./plugin-state.js";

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
  
  const runtime = getRuntime();
  if (!runtime?.channel) {
    logger?.error(`[${account.accountId}] Cannot dispatch: plugin runtime not available`);
    return false;
  }
  
  try {
    const { routing, reply, pairing } = runtime.channel;
    
    // Resolve routing
    const chatType = message.chatType === "p2p" ? "direct" : "group";
    const peerId = chatType === "direct" ? message.senderId : message.chatId;
    
    const route = routing.resolveAgentRoute({
      cfg,
      channel: "lark",
      accountId: account.accountId,
      peer: {
        kind: chatType === "direct" ? "dm" : "group",
        id: peerId,
      },
    });
    
    // Format the inbound message envelope
    const senderLabel = message.senderId;
    const body = reply.formatInboundEnvelope?.({
      channel: "Lark",
      from: senderLabel,
      timestamp: message.timestamp,
      body: message.text,
      chatType,
      sender: { id: message.senderId },
    }) ?? `[Lark] ${message.text}`;
    
    // Build the context
    const ctx = reply.finalizeInboundContext({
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
      // For routing replies back
      OriginatingChannel: "lark",
      OriginatingTo: message.chatType === "p2p" ? message.senderId : message.chatId,
    });
    
    // Create a reply dispatcher
    const dispatcher = reply.createReplyDispatcherWithTyping({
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
    
    // Dispatch the message through the reply pipeline
    const result = await reply.dispatchReplyFromConfig({
      ctx,
      cfg,
      dispatcher,
    });
    
    logger?.info(`[${account.accountId}] Dispatched message: queued=${result?.queuedFinal ?? false}`);
    return result?.queuedFinal ?? false;
    
  } catch (err) {
    logger?.error(`[${account.accountId}] Dispatch error: ${String(err)}`);
    return false;
  }
}
