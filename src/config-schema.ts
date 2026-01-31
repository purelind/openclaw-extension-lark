/**
 * Lark channel config JSON schema
 */

export const LarkConfigSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    enabled: {
      type: "boolean",
      description: "Enable the Lark channel",
    },
    appId: {
      type: "string",
      description: "Lark App ID from the open platform",
    },
    appSecret: {
      type: "string",
      description: "Lark App Secret",
    },
    verificationToken: {
      type: "string",
      description: "Webhook verification token",
    },
    encryptKey: {
      type: "string",
      description: "Message encryption key (optional)",
    },
    webhookPath: {
      type: "string",
      description: "Custom webhook path (default: /webhook/lark)",
    },
    dmPolicy: {
      type: "string",
      enum: ["open", "pairing", "allowlist"],
      description: "DM access policy",
    },
    allowFrom: {
      type: "array",
      items: { type: "string" },
      description: "Allowed sender IDs (for allowlist policy)",
    },
    accounts: {
      type: "object",
      additionalProperties: {
        type: "object",
        properties: {
          enabled: { type: "boolean" },
          name: { type: "string" },
          appId: { type: "string" },
          appSecret: { type: "string" },
          verificationToken: { type: "string" },
          encryptKey: { type: "string" },
          webhookPath: { type: "string" },
          dmPolicy: {
            type: "string",
            enum: ["open", "pairing", "allowlist"],
          },
          allowFrom: {
            type: "array",
            items: { type: "string" },
          },
        },
      },
      description: "Multiple account configurations",
    },
  },
} as const;

export const LarkConfigUiHints = {
  appId: { label: "App ID", placeholder: "cli_xxxxxxxxxx" },
  appSecret: { label: "App Secret", sensitive: true },
  verificationToken: { label: "Verification Token", sensitive: true },
  encryptKey: { label: "Encrypt Key", sensitive: true },
  webhookPath: { label: "Webhook Path", placeholder: "/webhook/lark" },
  dmPolicy: { label: "DM Policy" },
  allowFrom: { label: "Allowed Senders" },
};
