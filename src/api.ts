/**
 * Lark API client utilities
 */

import type {
  LarkTokenResponse,
  LarkSendMessageRequest,
  LarkSendMessageResponse,
  LarkResult,
  ResolvedLarkAccount,
} from "./types.js";

const LARK_API_BASE = "https://open.feishu.cn/open-apis";
const LARK_INTL_API_BASE = "https://open.larksuite.com/open-apis";

/** Token cache */
interface TokenCache {
  token: string;
  expiresAt: number;
}

const tokenCache = new Map<string, TokenCache>();

/**
 * Get the API base URL (Feishu for China, Larksuite for international)
 */
export function getApiBase(international = false): string {
  return international ? LARK_INTL_API_BASE : LARK_API_BASE;
}

/**
 * Get tenant access token (with caching)
 */
export async function getTenantAccessToken(
  account: ResolvedLarkAccount,
  opts?: { international?: boolean }
): Promise<LarkResult<string>> {
  const { appId, config } = account;
  const appSecret = config.appSecret;

  if (!appId || !appSecret) {
    return { ok: false, error: "Missing appId or appSecret" };
  }

  // Check cache
  const cacheKey = `${appId}:${opts?.international ? "intl" : "cn"}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60000) {
    return { ok: true, data: cached.token };
  }

  // Fetch new token
  const apiBase = getApiBase(opts?.international);
  const url = `${apiBase}/auth/v3/tenant_access_token/internal`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        app_id: appId,
        app_secret: appSecret,
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const data = (await response.json()) as LarkTokenResponse;

    if (data.code !== 0) {
      return {
        ok: false,
        error: data.msg || `Lark API error code: ${data.code}`,
        code: data.code,
      };
    }

    if (!data.tenant_access_token) {
      return { ok: false, error: "No token in response" };
    }

    // Cache the token
    const expiresAt = Date.now() + (data.expire ?? 7200) * 1000;
    tokenCache.set(cacheKey, {
      token: data.tenant_access_token,
      expiresAt,
    });

    return { ok: true, data: data.tenant_access_token };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Send a message via Lark API
 */
export async function sendLarkMessage(
  account: ResolvedLarkAccount,
  request: LarkSendMessageRequest,
  opts?: { international?: boolean; receiveIdType?: string }
): Promise<LarkResult<LarkSendMessageResponse["data"]>> {
  const tokenResult = await getTenantAccessToken(account, opts);
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const apiBase = getApiBase(opts?.international);
  const receiveIdType = opts?.receiveIdType ?? "open_id";
  const url = `${apiBase}/im/v1/messages?receive_id_type=${receiveIdType}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenResult.data}`,
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const data = (await response.json()) as LarkSendMessageResponse;

    if (data.code !== 0) {
      return {
        ok: false,
        error: data.msg || `Lark API error code: ${data.code}`,
        code: data.code,
      };
    }

    return { ok: true, data: data.data };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Reply to a message
 */
export async function replyLarkMessage(
  account: ResolvedLarkAccount,
  messageId: string,
  content: { msg_type: string; content: string },
  opts?: { international?: boolean }
): Promise<LarkResult<LarkSendMessageResponse["data"]>> {
  const tokenResult = await getTenantAccessToken(account, opts);
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const apiBase = getApiBase(opts?.international);
  const url = `${apiBase}/im/v1/messages/${messageId}/reply`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenResult.data}`,
      },
      body: JSON.stringify(content),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const data = (await response.json()) as LarkSendMessageResponse;

    if (data.code !== 0) {
      return {
        ok: false,
        error: data.msg || `Lark API error code: ${data.code}`,
        code: data.code,
      };
    }

    return { ok: true, data: data.data };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Clear the token cache (for testing or when credentials change)
 */
export function clearTokenCache(): void {
  tokenCache.clear();
}
