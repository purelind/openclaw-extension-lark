/**
 * Lark/Feishu API types
 */

/** Lark channel configuration */
export interface LarkChannelConfig {
  enabled?: boolean;
  appId?: string;
  appSecret?: string;
  verificationToken?: string;
  encryptKey?: string;
  webhookPath?: string;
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

/** Lark API access token response */
export interface LarkTokenResponse {
  code: number;
  msg: string;
  tenant_access_token?: string;
  expire?: number;
}

/** Lark message types */
export type LarkMessageType = "text" | "image" | "file" | "interactive" | "post";

/** Lark send message request */
export interface LarkSendMessageRequest {
  receive_id: string;
  msg_type: LarkMessageType;
  content: string;
  uuid?: string;
}

/** Lark send message response */
export interface LarkSendMessageResponse {
  code: number;
  msg: string;
  data?: {
    message_id: string;
    root_id?: string;
    parent_id?: string;
    create_time?: string;
  };
}

/** Lark webhook event header */
export interface LarkEventHeader {
  event_id: string;
  event_type: string;
  create_time: string;
  token: string;
  app_id: string;
  tenant_key: string;
}

/** Lark webhook event (v2.0 schema) */
export interface LarkEvent {
  schema: string;
  header: LarkEventHeader;
  event: LarkMessageEvent | LarkUrlVerificationEvent;
}

/** Lark URL verification event */
export interface LarkUrlVerificationEvent {
  type: "url_verification";
  challenge: string;
  token: string;
}

/** Lark message event */
export interface LarkMessageEvent {
  sender: {
    sender_id: {
      open_id: string;
      user_id?: string;
      union_id?: string;
    };
    sender_type: string;
    tenant_key?: string;
  };
  message: {
    message_id: string;
    root_id?: string;
    parent_id?: string;
    create_time: string;
    chat_id: string;
    chat_type: "p2p" | "group";
    message_type: LarkMessageType;
    content: string;
    mentions?: LarkMention[];
  };
}

/** Lark mention in message */
export interface LarkMention {
  key: string;
  id: {
    open_id: string;
    user_id?: string;
    union_id?: string;
  };
  name: string;
  tenant_key?: string;
}

/** Lark API error */
export interface LarkApiError {
  code: number;
  msg: string;
}

/** Result type for operations */
export type LarkResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: number };
