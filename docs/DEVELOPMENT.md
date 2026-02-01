# Development Guide

This document contains technical references for developers contributing to this plugin.

## Lark API References

### Message Reaction API

- [Emoji Types List](https://open.feishu.cn/document/server-docs/im-v1/message-reaction/emojis-introduce) - All available emoji_type values
- [Add Reaction](https://open.feishu.cn/document/server-docs/im-v1/message-reaction/create) - POST /im/v1/messages/:message_id/reactions
- [Remove Reaction](https://open.feishu.cn/document/server-docs/im-v1/message-reaction/delete) - DELETE /im/v1/messages/:message_id/reactions/:reaction_id

### Message API

- [Send Message](https://open.feishu.cn/document/server-docs/im-v1/message/create) - POST /im/v1/messages
- [Reply Message](https://open.feishu.cn/document/server-docs/im-v1/message/reply) - POST /im/v1/messages/:message_id/reply

### WebSocket Long Connection

- [Long Connection Overview](https://open.feishu.cn/document/server-docs/event-subscription-guide/long-connection-based-event-subscription) - Event subscription via WebSocket
