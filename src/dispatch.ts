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
 * Create a simple reply dispatcher that matches OpenClaw's expected interface
 * Note: With OriginatingChannel set, replies route through OpenClaw's outbound system,
 * so this dispatcher is mainly a fallback.
 */
function createSimpleDispatcher(sendReply: (text: string) => Promise<void>) {
  const queuedCounts = { tool: 0, block: 0, final: 0 };
  let sendChain = Promise.resolve();
  
  const enqueue = (kind: "tool" | "block" | "final", payload: { text?: string }) => {
    const text = payload?.text?.trim();
    if (!text) return false;
    
    queuedCounts[kind] += 1;
    sendChain = sendChain
      .then(() => sendReply(text))
      .catch((err) => console.error(`[lark] ${kind} send error:`, err));
    
    return true;
  };
  
  return {
    sendToolResult: (payload: { text?: string }) => enqueue("tool", payload),
    sendBlockReply: (payload: { text?: string }) => enqueue("block", payload),
    sendFinalReply: (payload: { text?: string }) => enqueue("final", payload),
    waitForIdle: () => sendChain,
    getQueuedCounts: () => ({ ...queuedCounts }),
  };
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
    const { routing, reply } = runtime.channel;
    
    if (!routing?.resolveAgentRoute || !reply?.finalizeInboundContext || !reply?.dispatchReplyFromConfig) {
      logger?.error(`[${account.accountId}] Cannot dispatch: required runtime methods not available`);
      return false;
    }
    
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
    }) ?? `[Lark] ${senderLabel}: ${message.text}`;
    
    // Build the context
    // Set OriginatingChannel so replies route back to Lark
    const replyTo = message.chatType === "p2p" ? message.senderId : message.chatId;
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
      // Route replies back to Lark
      OriginatingChannel: "lark",
      OriginatingTo: replyTo,
    });
    
    // Create a simple dispatcher with required methods
    const dispatcher = createSimpleDispatcher(async (text) => {
      await sendReply(replyTo, text);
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
