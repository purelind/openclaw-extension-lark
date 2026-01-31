/**
 * Lark channel plugin definition
 */

import type { ResolvedLarkAccount } from "./types.js";
import {
  listLarkAccountIds,
  resolveLarkAccount,
  resolveDefaultLarkAccountId,
  DEFAULT_ACCOUNT_ID,
} from "./accounts.js";
import { sendLarkTextMessage, deleteLarkMessage, looksLikeLarkId, normalizeLarkTarget } from "./send.js";
import { getLarkClient } from "./client.js";
import { startLarkWSClient, stopLarkWSClient, isLarkWSClientRunning } from "./ws-client.js";
import { getPairing } from "./plugin-state.js";
import { dispatchLarkMessage } from "./dispatch.js";

// Note: These types would be imported from openclaw/plugin-sdk in production
interface ChannelMeta {
  id: string;
  label: string;
  selectionLabel: string;
  detailLabel?: string;
  docsPath: string;
  docsLabel: string;
  blurb: string;
  systemImage?: string;
  aliases: string[];
  order: number;
}

interface ChannelAccountSnapshot {
  accountId: string;
  name: string;
  enabled: boolean;
  configured: boolean;
}

type OpenClawConfig = Record<string, unknown>;

const meta: ChannelMeta = {
  id: "lark",
  label: "Lark/飞书",
  selectionLabel: "Lark/Feishu (飞书)",
  detailLabel: "Lark",
  docsPath: "/channels/lark",
  docsLabel: "lark",
  blurb: "Messaging via Lark/Feishu Bot API with WebSocket.",
  systemImage: "message.fill",
  aliases: ["feishu", "飞书"],
  order: 70,
};

/**
 * Lark channel plugin implementation
 */
const PAIRING_APPROVED_MESSAGE = "✅ Access approved! You can now chat with me.";

export const larkPlugin = {
  id: "lark",
  meta,

  pairing: {
    idLabel: "larkOpenId",
    normalizeAllowEntry: (entry: string) => normalizeLarkTarget(entry.replace(/^lark:/i, "")),
    notifyApproval: async ({ cfg, id }: { cfg: OpenClawConfig; id: string }) => {
      const account = resolveLarkAccount({ cfg });
      await sendLarkTextMessage(id, PAIRING_APPROVED_MESSAGE, { account });
    },
  },

  capabilities: {
    chatTypes: ["direct", "group"],
    media: true,
    reply: true,
  },

  reload: {
    configPrefixes: ["channels.lark"],
  },

  config: {
    listAccountIds: (cfg: OpenClawConfig) => listLarkAccountIds(cfg),
    resolveAccount: (cfg: OpenClawConfig, accountId?: string | null) =>
      resolveLarkAccount({ cfg, accountId }),
    defaultAccountId: (cfg: OpenClawConfig) => resolveDefaultLarkAccountId(cfg),
    isConfigured: (account: ResolvedLarkAccount) => account.configured,
    describeAccount: (account: ResolvedLarkAccount): ChannelAccountSnapshot => ({
      accountId: account.accountId,
      name: account.name,
      enabled: account.enabled,
      configured: account.configured,
    }),
    resolveAllowFrom: ({ cfg, accountId }: { cfg: OpenClawConfig; accountId?: string }) =>
      (resolveLarkAccount({ cfg, accountId }).config.allowFrom ?? []).map(String),
  },

  security: {
    resolveDmPolicy: ({
      cfg,
      accountId,
      account,
    }: {
      cfg: OpenClawConfig;
      accountId?: string;
      account: ResolvedLarkAccount;
    }) => {
      const resolvedAccountId = accountId ?? account.accountId ?? DEFAULT_ACCOUNT_ID;
      const basePath = `channels.lark.`;
      return {
        policy: account.config.dmPolicy ?? "pairing",
        allowFrom: account.config.allowFrom ?? [],
        policyPath: `${basePath}dmPolicy`,
        allowFromPath: basePath,
        approveHint: `Use: openclaw pairing approve lark <code>`,
        normalizeEntry: (raw: string) => normalizeLarkTarget(raw.replace(/^lark:/i, "")),
      };
    },
  },

  messaging: {
    normalizeTarget: (target: string) => normalizeLarkTarget(target),
    targetResolver: {
      looksLikeId: looksLikeLarkId,
      hint: "<open_id|chat_id|email>",
    },
  },

  outbound: {
    deliveryMode: "direct",
    textChunkLimit: 4000,
    resolveTarget: ({ to }: { to?: string }) => {
      const trimmed = to?.trim();
      if (!trimmed) {
        return {
          ok: false,
          error: new Error("Delivering to Lark requires --to <open_id|chat_id|email>"),
        };
      }
      return { ok: true, to: trimmed };
    },
    sendText: async ({
      cfg,
      to,
      text,
      accountId,
      replyToId,
    }: {
      cfg: OpenClawConfig;
      to: string;
      text: string;
      accountId?: string;
      replyToId?: string;
    }) => {
      const account = resolveLarkAccount({ cfg, accountId });
      const result = await sendLarkTextMessage(to, text, {
        account,
        replyToMessageId: replyToId,
      });
      return { channel: "lark", ...result };
    },
    sendMedia: async ({
      cfg,
      to,
      text,
      mediaUrl,
      accountId,
      replyToId,
    }: {
      cfg: OpenClawConfig;
      to: string;
      text?: string;
      mediaUrl?: string;
      accountId?: string;
      replyToId?: string;
    }) => {
      const account = resolveLarkAccount({ cfg, accountId });
      // For now, just send text if there's media URL mentioned
      // TODO: Implement proper media upload and sending
      const messageText = text || (mediaUrl ? `[Media: ${mediaUrl}]` : "");
      if (!messageText) {
        return { channel: "lark", ok: false, error: "No content to send" };
      }
      const result = await sendLarkTextMessage(to, messageText, {
        account,
        replyToMessageId: replyToId,
      });
      return { channel: "lark", ...result };
    },
  },

  status: {
    defaultRuntime: {
      accountId: DEFAULT_ACCOUNT_ID,
      running: false,
      lastStartAt: null,
      lastStopAt: null,
      lastError: null,
    },
    probeAccount: async ({ account }: { account: ResolvedLarkAccount }) => {
      const client = getLarkClient(account);
      if (!client) {
        return { ok: false, error: "Not configured" };
      }
      return { ok: true, wsRunning: isLarkWSClientRunning(account.accountId) };
    },
    buildAccountSnapshot: ({
      account,
      runtime,
    }: {
      account: ResolvedLarkAccount;
      runtime?: { running?: boolean; lastStartAt?: number | null };
    }) => ({
      accountId: account.accountId,
      name: account.name,
      enabled: account.enabled,
      configured: account.configured,
      running: runtime?.running ?? false,
      connected: isLarkWSClientRunning(account.accountId),
      lastStartAt: runtime?.lastStartAt ?? null,
    }),
  },

  gateway: {
    startAccount: async (ctx: {
      account: ResolvedLarkAccount;
      cfg: OpenClawConfig;
      setStatus: (patch: Record<string, unknown>) => void;
      log?: { info: (msg: string) => void; error: (msg: string) => void; warn?: (msg: string) => void };
      abortSignal?: AbortSignal;
    }) => {
      const { account, cfg, setStatus, log } = ctx;
      // Get pairing utilities from plugin state (stored during registration)
      const pairing = getPairing();
      log?.info(`[${account.accountId}] pairing utils available: ${!!pairing}`);
      const apiClient = getLarkClient(account);

      if (!apiClient) {
        log?.error(`[${account.accountId}] Cannot start: missing credentials`);
        setStatus({
          accountId: account.accountId,
          running: false,
          lastError: "Missing appId or appSecret",
        });
        return () => {};
      }

      // Resolve DM policy and allowlist
      const dmPolicy = account.config.dmPolicy ?? "pairing";
      const configAllowFrom = (account.config.allowFrom ?? []).map(String);

      // Start WebSocket client
      const cleanup = startLarkWSClient({
        account,
        apiClient,
        onMessage: async (message) => {
          const senderId = message.senderId;
          const chatType = message.chatType;

          // For DMs, check access policy
          if (chatType === "p2p" && dmPolicy !== "open") {
            // Read dynamic allowlist from store
            let storeAllowFrom: string[] = [];
            try {
              storeAllowFrom = await pairing?.readAllowFromStore("lark") ?? [];
            } catch {
              // Ignore errors reading store
            }

            // Combine config and store allowlists
            const effectiveAllowFrom = [...configAllowFrom, ...storeAllowFrom];
            
            // Check if sender is allowed
            const isAllowed = effectiveAllowFrom.some((entry) => {
              const normalized = normalizeLarkTarget(entry.replace(/^lark:/i, ""));
              return normalized === senderId || normalized === message.senderOpenId;
            });

            if (!isAllowed) {
              if (dmPolicy === "pairing" && pairing) {
                // Generate pairing code
                const { code, created } = await pairing.upsertPairingRequest({
                  channel: "lark",
                  id: senderId,
                  meta: {
                    openId: message.senderOpenId,
                    chatId: message.chatId,
                  },
                });

                if (created) {
                  log?.info(`[${account.accountId}] Pairing request from ${senderId}`);
                  
                  // Send pairing reply
                  const replyText = pairing.buildPairingReply({
                    channel: "lark",
                    idLine: `Your Lark open_id: ${senderId}`,
                    code,
                  });

                  try {
                    await sendLarkTextMessage(senderId, replyText, { account });
                  } catch (err) {
                    log?.error?.(`[${account.accountId}] Failed to send pairing reply: ${String(err)}`);
                  }
                }
              } else {
                log?.info?.(`[${account.accountId}] Blocked message from ${senderId} (dmPolicy=${dmPolicy})`);
              }

              // Don't process this message further
              return;
            }
          }

          // Send typing indicator before processing
          const replyTo = message.chatType === "p2p" ? message.senderId : message.chatId;
          let typingMessageId: string | undefined;
          
          try {
            const typingResult = await sendLarkTextMessage(replyTo, "🤔💭", { account });
            if (typingResult.ok && typingResult.messageId) {
              typingMessageId = typingResult.messageId;
            }
          } catch (err) {
            log?.error?.(`[${account.accountId}] Failed to send typing indicator: ${String(err)}`);
          }

          // Dispatch message through OpenClaw's agent pipeline
          try {
            await dispatchLarkMessage({
              account,
              message,
              cfg,
              sendReply: async (to, text) => {
                await sendLarkTextMessage(to, text, { account });
              },
              logger: log,
            });
          } finally {
            // Delete typing indicator after reply is sent
            if (typingMessageId) {
              try {
                await deleteLarkMessage(typingMessageId, account);
              } catch (err) {
                log?.error?.(`[${account.accountId}] Failed to delete typing indicator: ${String(err)}`);
              }
            }
          }
        },
        logger: log,
      });

      setStatus({
        accountId: account.accountId,
        running: true,
        lastStartAt: Date.now(),
      });

      log?.info(`[${account.accountId}] Lark channel started (WebSocket mode)`);

      // Return cleanup function
      return () => {
        cleanup();
        setStatus({
          accountId: account.accountId,
          running: false,
          lastStopAt: Date.now(),
        });
        log?.info(`[${account.accountId}] Lark channel stopped`);
      };
    },
  },
};
