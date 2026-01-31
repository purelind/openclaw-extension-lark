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

export interface PluginState {
  pairing?: PairingUtils;
  runtime?: {
    handleInboundMessage?: (msg: Record<string, unknown>) => Promise<void>;
  };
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
  return pluginState.pairing;
}

export function getRuntime(): PluginState["runtime"] {
  return pluginState.runtime;
}
