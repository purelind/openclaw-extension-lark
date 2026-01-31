# openclaw-extension-lark

Lark/Feishu (飞书) channel plugin for [OpenClaw](https://github.com/openclaw/openclaw).

## Features

- 📨 Send and receive messages via Lark/Feishu Bot
- 🔌 **WebSocket long connection** — no public URL required!
- 👥 Support for direct messages and group chats
- 🖼️ Media support (images, files)
- 🔒 Works behind firewalls and NAT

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
      appSecret: "YOUR_APP_SECRET"
    }
  }
}
```

### Feishu vs Lark (International)

By default, the plugin connects to **Feishu** (飞书, China mainland API).
For international **Lark**, add `international: true`:

```json5
{
  channels: {
    lark: {
      appId: "YOUR_APP_ID",
      appSecret: "YOUR_APP_SECRET",
      international: true  // Use Lark (international) instead of Feishu
    }
  }
}
```

| Setting | API Domain | Region |
|---------|-----------|--------|
| `international: false` (default) | `open.feishu.cn` | China mainland |
| `international: true` | `open.larksuite.com` | International |

### Multi-account support

```json5
{
  channels: {
    lark: {
      accounts: {
        work: {
          appId: "cli_work_app",
          appSecret: "secret1",
          enabled: true
        },
        personal: {
          appId: "cli_personal_app", 
          appSecret: "secret2",
          enabled: true
        }
      }
    }
  }
}
```

You can also mix Feishu and Lark in multi-account mode:

```json5
{
  channels: {
    lark: {
      accounts: {
        china: {
          appId: "cli_feishu_app",
          appSecret: "secret1",
          international: false  // Feishu (default)
        },
        global: {
          appId: "cli_lark_app",
          appSecret: "secret2",
          international: true   // Lark international
        }
      }
    }
  }
}
```

## Feishu Setup

1. **Create App**: Go to [Feishu Open Platform](https://open.feishu.cn/) and create a self-built app

2. **Enable Bot**: In your app settings, enable the Bot capability

3. **Add Permissions**:
   - `im:message:send_as_bot` — Send messages as bot
   - `im:message.p2p_msg:readonly` — Receive DM messages
   - `im:message.group_at_msg:readonly` — Receive group @mentions
   - `im:message.group_msg` — Receive all group messages (optional)

4. **Configure Events**:
   - Go to "Events and Callbacks" (事件与回调)
   - Set subscription mode to **"Long Connection"** (长连接) — Recommended!
   - Add event: `im.message.receive_v1`

5. **Publish App**: Submit for review and publish

## Why WebSocket?

Traditional webhook requires a public URL, SSL certificates, and firewall configuration. WebSocket long connection mode:

- ✅ No public IP or domain needed
- ✅ No ngrok or tunnel tools
- ✅ No encryption/decryption handling
- ✅ Works behind corporate firewalls
- ✅ 5-minute setup!

## Development

```bash
# Install dependencies
pnpm install

# Run tests
pnpm test

# Type check
pnpm run typecheck
```

## License

MIT

## Authors

- Leaf & Luna 🌙
