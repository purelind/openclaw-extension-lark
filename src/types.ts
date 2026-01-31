/**
 * Lark/Feishu channel types
 */

/** Lark channel configuration */
export interface LarkChannelConfig {
  enabled?: boolean;
  appId?: string;
  appSecret?: string;
  verificationToken?: string;
  encryptKey?: string;
  webhookPath?: string;
  /** Use international Lark API instead of Feishu */
  international?: boolean;
  /** DM policy: "open" | "pairing" | "allowlist" */
  dmPolicy?: "open" | "pairing" | "allowlist";
  allowFrom?: string[];
  accounts?: Record<string, LarkAccountConfig>;
}

/** Per-account configuration */
export interface LarkAccountConfig {
  enabled?: boolean;
  name?: string;
  appId?: string;
  appSecret?: string;
  verificationToken?: string;
  encryptKey?: string;
  webhookPath?: string;
  international?: boolean;
  dmPolicy?: "open" | "pairing" | "allowlist";
  allowFrom?: string[];
}

/** Resolved account with defaults applied */
export interface ResolvedLarkAccount {
  accountId: string;
  name: string;
  enabled: boolean;
  configured: boolean;
  appId: string | null;
  config: LarkAccountConfig;
}

/** Result type for operations */
export type LarkResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: number };

/** Send result */
export interface SendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

/** Parsed inbound message */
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
