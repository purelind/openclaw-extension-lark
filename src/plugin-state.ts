/**
 * Shared plugin state - stores references from plugin registration
 */

export interface PairingUtils {
  buildPairingReply: (params: { channel: string; idLine: string; code: string }) => string;
  readAllowFromStore: (channel: string) => Promise<string[]>;
  upsertPairingRequest: (params: {
    channel: string;
    id: string;
    meta?: Record<string, unknown>;
  }) => Promise<{ code: string; created: boolean }>;
}

export interface PluginRuntime {
  channel?: {
    pairing?: PairingUtils;
    routing?: {
      resolveAgentRoute: (opts: Record<string, unknown>) => { sessionKey: string; agentId: string; accountId: string };
    };
    reply?: {
      finalizeInboundContext: (ctx: Record<string, unknown>) => Record<string, unknown>;
      createReplyDispatcherWithTyping: (opts: Record<string, unknown>) => Record<string, unknown>;
      dispatchReplyFromConfig: (opts: Record<string, unknown>) => Promise<{ queuedFinal: boolean }>;
      formatInboundEnvelope?: (opts: Record<string, unknown>) => string;
    };
  };
}

export interface PluginState {
  pairing?: PairingUtils;
  runtime?: PluginRuntime;
}

// Global plugin state - set during plugin registration
let pluginState: PluginState = {};

export function setPluginState(state: Partial<PluginState>): void {
  pluginState = { ...pluginState, ...state };
}

export function getPluginState(): PluginState {
  return pluginState;
}

export function getPairing(): PairingUtils | undefined {
  return pluginState.pairing ?? pluginState.runtime?.channel?.pairing;
}

export function getRuntime(): PluginRuntime | undefined {
  return pluginState.runtime;
}
