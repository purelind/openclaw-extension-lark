/**
 * Lark message sending utilities
 */

import type { LarkResult, ResolvedLarkAccount } from "./types.js";
import { sendLarkMessage, replyLarkMessage } from "./api.js";

interface SendOptions {
  account: ResolvedLarkAccount;
  replyToMessageId?: string;
  international?: boolean;
}

interface SendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Send a text message to a user or chat
 */
export async function sendLarkTextMessage(
  to: string,
  text: string,
  opts: SendOptions
): Promise<SendResult> {
  const { account, replyToMessageId, international } = opts;

  // Determine the receive_id_type based on the target format
  const receiveIdType = detectReceiveIdType(to);

  const content = JSON.stringify({ text });

  // If replying to a message, use the reply API
  if (replyToMessageId) {
    const result = await replyLarkMessage(
      account,
      replyToMessageId,
      { msg_type: "text", content },
      { international }
    );

    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    return {
      ok: true,
      messageId: result.data?.message_id,
    };
  }

  // Otherwise, send a new message
  const result = await sendLarkMessage(
    account,
    {
      receive_id: to,
      msg_type: "text",
      content,
    },
    { international, receiveIdType }
  );

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  return {
    ok: true,
    messageId: result.data?.message_id,
  };
}

/**
 * Detect the receive_id_type based on ID format
 */
function detectReceiveIdType(id: string): string {
  // open_id starts with "ou_"
  if (id.startsWith("ou_")) {
    return "open_id";
  }
  // user_id is usually a numeric string or custom format
  if (id.startsWith("u_")) {
    return "user_id";
  }
  // union_id starts with "on_"
  if (id.startsWith("on_")) {
    return "union_id";
  }
  // chat_id starts with "oc_"
  if (id.startsWith("oc_")) {
    return "chat_id";
  }
  // email format
  if (id.includes("@")) {
    return "email";
  }
  // Default to open_id
  return "open_id";
}

/**
 * Normalize a Lark target ID
 */
export function normalizeLarkTarget(target: string): string {
  return target.trim();
}

/**
 * Check if a string looks like a Lark ID
 */
export function looksLikeLarkId(id: string): boolean {
  const trimmed = id.trim();
  return (
    trimmed.startsWith("ou_") ||
    trimmed.startsWith("oc_") ||
    trimmed.startsWith("on_") ||
    trimmed.startsWith("u_") ||
    /^lark:/i.test(trimmed)
  );
}
