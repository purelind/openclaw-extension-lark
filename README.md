# openclaw-extension-lark

Lark/Feishu (飞书) channel plugin for [OpenClaw](https://github.com/openclaw/openclaw).

## Features

- 📨 Send and receive messages via Lark/Feishu Bot
- 👥 Support for direct messages and group chats
- 🖼️ Media support (images, files)
- 🔒 Webhook verification and security

## Installation

```bash
openclaw plugins install /path/to/openclaw-extension-lark
```

Or for development:

```bash
openclaw plugins install -l /path/to/openclaw-extension-lark
```

## Configuration

Add to your OpenClaw config:

```json5
{
  channels: {
    lark: {
      enabled: true,
      appId: "YOUR_APP_ID",
      appSecret: "YOUR_APP_SECRET",
      // Verification token for webhook
      verificationToken: "YOUR_VERIFICATION_TOKEN",
      // Optional: Encrypt key for message decryption
      encryptKey: "YOUR_ENCRYPT_KEY"
    }
  }
}
```

## Setup

1. Create a Lark/Feishu app at [Feishu Open Platform](https://open.feishu.cn/)
2. Enable Bot capability
3. Configure webhook URL: `https://your-gateway/webhook/lark`
4. Subscribe to message events
5. Add app credentials to OpenClaw config

## Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Type check
npm run typecheck
```

## License

MIT
