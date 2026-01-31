# Lark/飞书 Channel Plugin for OpenClaw

Connect OpenClaw to Lark (飞书) using the official Bot API with WebSocket long connection.

## Features

- ✅ **WebSocket Connection** - No public URL required, uses Lark's long connection mode
- ✅ **DM Support** - Direct messages with pairing-based access control
- ✅ **Group Chat** - Support for group conversations
- ✅ **Message Deduplication** - Handles Lark's duplicate event delivery
- ✅ **International Support** - Works with both Lark (international) and Feishu (China)

## Installation

This plugin is auto-loaded by OpenClaw from the extensions directory.

```bash
# Clone to extensions directory
cd ~/.openclaw/extensions
git clone https://github.com/your-repo/lark.git

# Install dependencies
cd lark
npm install
```

## Configuration

Add to your `~/.openclaw/config.yaml`:

### China (飞书) - Default

```yaml
channels:
  lark:
    enabled: true
    appId: "cli_your_app_id"
    appSecret: "your_app_secret"
```

### International (Lark)

```yaml
channels:
  lark:
    enabled: true
    appId: "cli_your_app_id"
    appSecret: "your_app_secret"
    international: true  # Use Lark domain instead of Feishu
```

### Multiple Accounts

```yaml
channels:
  lark:
    enabled: true
    appId: "cli_default_app"
    appSecret: "default_secret"
    accounts:
      work:
        appId: "cli_work_app"
        appSecret: "work_secret"
        international: true
```

## Access Control

### DM Policy (Default: `pairing`)

```yaml
channels:
  lark:
    dmPolicy: "pairing"  # Users must pair first (recommended)
    # dmPolicy: "open"   # Anyone can DM (not recommended)
    # dmPolicy: "allowlist"  # Only specific users
    # allowFrom:
    #   - "ou_user_open_id"
```

### Pairing Flow

1. User sends any message to the bot
2. Bot replies with a 6-character pairing code
3. Admin approves: `openclaw pairing approve lark <code>`
4. User is added to allowlist

## Lark App Setup

1. Go to [Lark Open Platform](https://open.larksuite.com/) (or [Feishu](https://open.feishu.cn/))
2. Create a new application
3. Enable "Bot" capability
4. Add required permissions:
   - `im:message` - Send and receive messages
   - `im:message.group_at_msg` - Receive @mentions in groups
   - `contact:user.id:readonly` - Read user IDs
5. Enable "Use Long Connection to Receive Events" in Event Subscriptions
6. Copy App ID and App Secret to config

## Testing

```bash
cd ~/.openclaw/extensions/lark
npm test
```

## Development

```bash
# Watch tests
npm run test:watch

# Type check
npm run typecheck

# Lint
npm run lint
```

## Architecture

```
src/
├── channel.ts      # Channel plugin definition
├── dispatch.ts     # Message dispatch to OpenClaw pipeline
├── send.ts         # Outbound message sending
├── ws-client.ts    # WebSocket client management
├── plugin-state.ts # Shared state between plugin and channel
└── types.ts        # TypeScript type definitions
```

## Emoji Reactions

The plugin supports Lark's emoji reaction API for message acknowledgment.

### Configuration

```yaml
messages:
  ackReaction: "Typing"        # Emoji shown when processing (default: Typing)
  removeAckAfterReply: true    # Remove emoji after reply (default: false)
```

### Common Emoji Types

| emoji_type | Description |
|------------|-------------|
| `Typing` | ⌨️ 正在输入 - Typing indicator (recommended for ack) |
| `OnIt` | 🌀 正在处理 - Processing/working on it |
| `DONE` | ✅ 完成 - Done/completed |
| `THUMBSUP` | 👍 赞 - Thumbs up |
| `OK` | 👌 OK |
| `THINKING` | 🤔 思考 - Thinking |
| `LGTM` | 👍 Looks Good To Me |
| `Get` | ✓ 收到 - Got it |

### Full Emoji List

See official documentation: https://open.feishu.cn/document/server-docs/im-v1/message-reaction/emojis-introduce

### Reaction API Reference

- Add reaction: https://open.feishu.cn/document/server-docs/im-v1/message-reaction/create
- Remove reaction: https://open.feishu.cn/document/server-docs/im-v1/message-reaction/delete

## Troubleshooting

### Messages not being received

1. Check WebSocket connection: `openclaw status`
2. Verify app credentials in config
3. Ensure bot has proper permissions in Lark admin

### Replies not sending

1. Verify `appId` and `appSecret` are correct
2. Check if bot has `im:message` permission
3. Look for errors in logs: `openclaw logs --follow`

### Duplicate messages

The plugin has built-in deduplication. If you still see duplicates, check:
- Message ID format in logs
- TTL settings (default: 5 minutes)

## License

MIT
