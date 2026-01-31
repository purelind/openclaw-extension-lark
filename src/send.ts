/**
 * Lark message sending using official SDK
 */

import type { ResolvedLarkAccount, SendResult } from "./types.js";
import { getLarkClient } from "./client.js";

interface SendOptions {
  account: ResolvedLarkAccount;
  replyToMessageId?: string;
}

/**
 * Determine receive_id_type based on ID format
 */
function detectReceiveIdType(
  id: string
): "open_id" | "user_id" | "union_id" | "email" | "chat_id" {
  if (id.startsWith("ou_")) return "open_id";
  if (id.startsWith("on_")) return "union_id";
  if (id.startsWith("oc_")) return "chat_id";
  if (id.includes("@")) return "email";
  return "open_id";
}

/**
 * Send a text message to a user or chat
 */
export async function sendLarkTextMessage(
  to: string,
  text: string,
  opts: SendOptions
): Promise<SendResult> {
  const { account, replyToMessageId } = opts;
  const client = getLarkClient(account);

  if (!client) {
    return { ok: false, error: "Lark client not configured (missing appId or appSecret)" };
  }

  try {
    // If replying to a message, use the reply API
    if (replyToMessageId) {
      const res = await client.im.message.reply({
        path: { message_id: replyToMessageId },
        data: {
          msg_type: "text",
          content: JSON.stringify({ text }),
        },
      });

      if (res.code !== 0) {
        return { ok: false, error: res.msg || `Lark API error: ${res.code}` };
      }

      return { ok: true, messageId: res.data?.message_id };
    }

    // Send a new message
    const receiveIdType = detectReceiveIdType(to);
    const res = await client.im.message.create({
      params: { receive_id_type: receiveIdType },
      data: {
        receive_id: to,
        msg_type: "text",
        content: JSON.stringify({ text }),
      },
    });

    if (res.code !== 0) {
      return { ok: false, error: res.msg || `Lark API error: ${res.code}` };
    }

    return { ok: true, messageId: res.data?.message_id };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Send an image message
 */
export async function sendLarkImageMessage(
  to: string,
  imageKey: string,
  opts: SendOptions
): Promise<SendResult> {
  const { account, replyToMessageId } = opts;
  const client = getLarkClient(account);

  if (!client) {
    return { ok: false, error: "Lark client not configured" };
  }

  try {
    if (replyToMessageId) {
      const res = await client.im.message.reply({
        path: { message_id: replyToMessageId },
        data: {
          msg_type: "image",
          content: JSON.stringify({ image_key: imageKey }),
        },
      });

      if (res.code !== 0) {
        return { ok: false, error: res.msg || `Lark API error: ${res.code}` };
      }

      return { ok: true, messageId: res.data?.message_id };
    }

    const receiveIdType = detectReceiveIdType(to);
    const res = await client.im.message.create({
      params: { receive_id_type: receiveIdType },
      data: {
        receive_id: to,
        msg_type: "image",
        content: JSON.stringify({ image_key: imageKey }),
      },
    });

    if (res.code !== 0) {
      return { ok: false, error: res.msg || `Lark API error: ${res.code}` };
    }

    return { ok: true, messageId: res.data?.message_id };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Upload an image and get image_key
 */
export async function uploadLarkImage(
  account: ResolvedLarkAccount,
  imageBuffer: Buffer,
  imageType: "message" | "avatar" = "message"
): Promise<{ ok: true; imageKey: string } | { ok: false; error: string }> {
  const client = getLarkClient(account);

  if (!client) {
    return { ok: false, error: "Lark client not configured" };
  }

  try {
    const res = await client.im.image.create({
      data: {
        image_type: imageType,
        image: imageBuffer,
      },
    });

    if (res.code !== 0) {
      return { ok: false, error: res.msg || `Lark API error: ${res.code}` };
    }

    return { ok: true, imageKey: res.data?.image_key ?? "" };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Add a reaction (emoji) to a message
 * 
 * Lark emoji types (from docs):
 * - "THUMBSUP" - 👍 赞
 * - "SURPRISED" - 😮 惊讶
 * - "FIRE" - 🔥 火
 * - "CLAP" - 👏 鼓掌
 * - "LAUGH" - 😂 笑哭
 * - "OK" - 👌 OK
 * - "HEART" - ❤️ 爱心
 * - "JIAYI" - +1 加一
 * - "FACEPALM" - 🤦 捂脸
 * - "SMILE" - 😊 微笑
 * - "�они" - 🤔 思考 (OnIt / ONIT)
 * - "DONE" - ✅ 完成
 * - "OnIt" - 🏃 正在处理
 * 
 * @see https://open.feishu.cn/document/server-docs/im-v1/message-reaction/emojis-introduce
 */
export async function addLarkReaction(
  messageId: string,
  emojiType: string,
  account: ResolvedLarkAccount
): Promise<{ ok: boolean; error?: string; reactionId?: string }> {
  const client = getLarkClient(account);

  if (!client) {
    return { ok: false, error: "Lark client not configured" };
  }

  try {
    console.log(`[lark] Adding reaction: messageId=${messageId} emoji=${emojiType}`);
    
    // Use im.v1.message.reaction API
    const res = await client.im.messageReaction.create({
      path: { message_id: messageId },
      data: {
        reaction_type: {
          emoji_type: emojiType,
        },
      },
    });

    console.log(`[lark] Reaction response: code=${res.code} msg=${res.msg} data=${JSON.stringify(res.data)}`);

    if (res.code !== 0) {
      return { ok: false, error: res.msg || `Lark API error: ${res.code}` };
    }

    return { ok: true, reactionId: res.data?.reaction_id };
  } catch (error) {
    console.error(`[lark] Reaction exception:`, error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Remove a reaction from a message
 */
export async function removeLarkReaction(
  messageId: string,
  reactionId: string,
  account: ResolvedLarkAccount
): Promise<{ ok: boolean; error?: string }> {
  const client = getLarkClient(account);

  if (!client) {
    return { ok: false, error: "Lark client not configured" };
  }

  try {
    const res = await client.im.messageReaction.delete({
      path: { 
        message_id: messageId,
        reaction_id: reactionId,
      },
    });

    if (res.code !== 0) {
      return { ok: false, error: res.msg || `Lark API error: ${res.code}` };
    }

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Delete a message
 */
export async function deleteLarkMessage(
  messageId: string,
  account: ResolvedLarkAccount
): Promise<{ ok: boolean; error?: string }> {
  const client = getLarkClient(account);

  if (!client) {
    return { ok: false, error: "Lark client not configured" };
  }

  try {
    const res = await client.im.message.delete({
      path: { message_id: messageId },
    });

    if (res.code !== 0) {
      return { ok: false, error: res.msg || `Lark API error: ${res.code}` };
    }

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Normalize a Lark target ID
 */
export function normalizeLarkTarget(target: string): string {
  return target.trim().replace(/^lark:/i, "");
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
    /^lark:/i.test(trimmed)
  );
}
