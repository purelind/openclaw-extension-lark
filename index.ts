/**
 * OpenClaw Lark/Feishu Channel Plugin
 *
 * Provides messaging integration with Lark (飞书) via WebSocket long connection.
 * No public URL required - works behind firewalls and NAT.
 */

import { larkPlugin } from "./src/channel.js";
import { setPluginState } from "./src/plugin-state.js";

// Plugin manifest
const plugin = {
  id: "lark",
  name: "Lark/飞书",
  description: "Lark/Feishu channel plugin for OpenClaw (WebSocket mode)",
  configSchema: {
    type: "object",
    additionalProperties: false,
    properties: {},
  },

  /**
   * Register the plugin with OpenClaw
   */
  register(api: OpenClawPluginApi) {
    // Debug: check what's available on the API
    api.logger?.info(`[lark] API keys: ${Object.keys(api).join(", ")}`);
    api.logger?.info(`[lark] pairing available: ${!!api.pairing}`);
    
    // Store pairing utilities for use in channel gateway
    setPluginState({
      pairing: api.pairing,
      runtime: api.runtime,
    });

    // Register the channel - OpenClaw will handle starting/stopping accounts
    // via the gateway.startAccount method defined in channel.ts
    api.registerChannel({ plugin: larkPlugin });

    api.logger?.info("[lark] Plugin registered (WebSocket mode)");
  },

  /**
   * Start the plugin - called when gateway starts
   * Account starting is handled by OpenClaw via gateway.startAccount
   */
  async start(_api: OpenClawPluginApi) {
    // Nothing to do here - OpenClaw calls gateway.startAccount for each account
  },

  /**
   * Stop the plugin - called when gateway stops
   * Account stopping is handled by OpenClaw via the cleanup function returned by gateway.startAccount
   */
  async stop(_api: OpenClawPluginApi) {
    // Nothing to do here - OpenClaw handles cleanup
  },
};

// TypeScript types for the plugin API
interface OpenClawPluginApi {
  config: Record<string, unknown>;
  runtime?: {
    handleInboundMessage?: (msg: Record<string, unknown>) => Promise<void>;
  };
  pairing?: {
    buildPairingReply: (params: { channel: string; idLine: string; code: string }) => string;
    readAllowFromStore: (channel: string) => Promise<string[]>;
    upsertPairingRequest: (params: {
      channel: string;
      id: string;
      meta?: Record<string, unknown>;
    }) => Promise<{ code: string; created: boolean }>;
  };
  logger?: {
    info: (msg: string) => void;
    error: (msg: string) => void;
  };
  registerChannel: (opts: { plugin: unknown }) => void;
}

export default plugin;
