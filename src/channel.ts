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
import { sendLarkTextMessage, looksLikeLarkId, normalizeLarkTarget } from "./send.js";
import { resolveWebhookPath, createLarkEventDispatcher } from "./webhook.js";
import { getLarkClient } from "./client.js";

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
  blurb: "Messaging via Lark/Feishu Bot API.",
  systemImage: "message.fill",
  aliases: ["feishu", "飞书"],
  order: 70,
};

/**
 * Lark channel plugin implementation
 */
export const larkPlugin = {
  id: "lark",
  meta,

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
        approveHint: `Use: openclaw approve lark <open_id>`,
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
      // Try to get a client - this validates credentials
      const client = getLarkClient(account);
      if (!client) {
        return { ok: false, error: "Not configured" };
      }
      // Could add an API call here to verify credentials
      return { ok: true };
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
      connected: runtime?.running ?? false,
      lastStartAt: runtime?.lastStartAt ?? null,
    }),
  },

  gateway: {
    startAccount: async (ctx: {
      account: ResolvedLarkAccount;
      cfg: OpenClawConfig;
      runtime?: unknown;
      setStatus: (patch: Record<string, unknown>) => void;
      log?: { info: (msg: string) => void; error: (msg: string) => void };
      abortSignal?: AbortSignal;
    }) => {
      const { account, setStatus, log, runtime } = ctx;
      const webhookPath = resolveWebhookPath(account);

      // Create event dispatcher with message handler
      const dispatcher = createLarkEventDispatcher({
        account,
        onMessage: async (message) => {
          // Route message through OpenClaw's message pipeline
          const rt = runtime as {
            handleInboundMessage?: (msg: Record<string, unknown>) => Promise<void>;
          } | undefined;
          
          await rt?.handleInboundMessage?.({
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
      });

      setStatus({
        accountId: account.accountId,
        running: true,
        lastStartAt: Date.now(),
        dispatcher,
      });

      log?.info(`[${account.accountId}] Lark channel started (webhook=${webhookPath})`);

      // Return cleanup function
      return () => {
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
