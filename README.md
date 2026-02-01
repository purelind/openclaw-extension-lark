# Lark/飞书 Channel Plugin for OpenClaw

Connect OpenClaw to Lark (飞书) using the official Bot API with WebSocket long connection.

## Features

- ✅ **WebSocket Connection** - No public URL required, uses Lark's long connection mode
- ✅ **DM Support** - Direct messages with pairing-based access control
- ✅ **Group Chat** - Support for group conversations
- ✅ **Message Deduplication** - Handles Lark's duplicate event delivery
- ✅ **International Support** - Works with both Lark (international) and Feishu (China)

## Installation

```bash
openclaw plugins install github:purelind/openclaw-extension-lark
```

To install a specific version:

```bash
# Install by tag (recommended)
openclaw plugins install github:purelind/openclaw-extension-lark#v2026.1.30

# Install by branch
openclaw plugins install github:purelind/openclaw-extension-lark#main
```

For development, clone and link locally:

```bash
git clone https://github.com/purelind/openclaw-extension-lark.git
cd openclaw-extension-lark
pnpm install
openclaw plugins install -l .
```

See [OpenClaw Plugins Documentation](https://docs.openclaw.ai/cli/plugins) for more details.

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

> ⚠️ **Note**: WebSocket long connection mode has only been tested with Feishu (China). International Lark support is untested - contributions welcome!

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

### 1. Create Application

1. Go to [Lark Open Platform](https://open.larksuite.com/) or [Feishu Open Platform](https://open.feishu.cn/)
2. Click "Create Custom App" (创建企业自建应用)
3. Fill in app name, description and icon

### 2. Add Bot Capability

1. Navigate to "Capabilities > Add Capabilities" (应用能力 > 添加应用能力)
2. Select "Add by Capability" tab, click "Add" on the "Bot" card

### 3. Configure Permissions (Quick Import)

1. Navigate to "Development > Permissions" (开发配置 > 权限管理)
2. Click "Batch Import/Export Permissions" (批量导入/导出权限)
3. In the "Import" tab, paste the following JSON and click "Next":

```json
{
  "scopes": {
    "tenant": [
      "im:chat:read",
      "im:chat:update",
      "im:message.group_at_msg:readonly",
      "im:message.p2p_msg:readonly",
      "im:message.reactions:read",
      "im:message.reactions:write_only",
      "im:message:readonly",
      "im:message:send_as_bot",
      "im:resource"
    ],
    "user": [
      "contact:user.employee_id:readonly"
    ]
  }
}
```

4. Confirm and click "Apply for Permissions" (申请开通)

### 4. Configure Events

1. Navigate to "Development > Events & Callbacks" (开发配置 > 事件与回调)
2. In "Event Configuration" tab, click edit button next to "Subscription Method"
3. Select **"Use Long Connection to Receive Events"** (使用长连接接收事件) and save
4. Click "Add Event" (添加事件)
5. Select "Subscribe as App" tab, check **"Receive Messages"** (接收消息) and confirm

### 5. Group Chat Permission (Optional)

If you want the bot to receive all messages in groups (not just @mentions):

1. In "Added Events", find "Receive Messages" and click "View Other Permissions"
2. Click **"Get All Messages in Group (Sensitive Permission)"** (获取群组中所有消息)
3. Click "Enable Permission" to apply

### 6. Get Credentials

1. Navigate to "Basic Info > Credentials" (基础信息 > 凭证与基础信息)
2. Copy **App ID** and **App Secret** to your config

### 7. Publish Application

1. Click "Create Version" at the top
2. Fill in version number and description
3. Click "Save" then "Confirm Publish"
4. Wait for admin approval

## Testing

```bash
cd ~/.openclaw/extensions/openclaw-extension-lark
pnpm test
```

## Development

```bash
# Watch tests
pnpm run test:watch

# Type check
pnpm run typecheck

# Lint
pnpm run lint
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

| Emoji | emoji_type | Emoji | emoji_type |
|:-----:|------------|:-----:|------------|
| ![Typing](docs/images/emoji/typing.png) | `Typing` | ![OnIt](docs/images/emoji/onit.png) | `OnIt` |
| ![DONE](docs/images/emoji/done.png) | `DONE` | ![Get](docs/images/emoji/get.png) | `Get` |
| ![THUMBSUP](docs/images/emoji/thumbsup.png) | `THUMBSUP` | ![OK](docs/images/emoji/ok.png) | `OK` |
| ![THINKING](docs/images/emoji/thinking.png) | `THINKING` | ![LGTM](docs/images/emoji/lgtm.png) | `LGTM` |
| ![CheckMark](docs/images/emoji/checkmark.png) | `CheckMark` | ![SMILE](docs/images/emoji/smile.png) | `SMILE` |

### Full Emoji List

See [official documentation](https://open.feishu.cn/document/server-docs/im-v1/message-reaction/emojis-introduce) for all available emoji types.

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
