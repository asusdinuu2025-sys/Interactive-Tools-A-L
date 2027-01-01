# Guardian chat delivery

Instant Private keeps ordinary text in a sender-only local outbox while the message is prepared. When Guardian is OFF, chat messages are inserted directly without Guardian AI, custom-word or spam screening. The existing database chat rate limit, authentication, ownership checks and attachment validation remain active.

When Guardian is ON for chat, the same send flow runs a synchronous Guardian check before the public INSERT. The database independently requires a one-use approval permit for the exact text. If the setting changes from OFF to ON while a client is open, a server-side moderation-required response invalidates the cached OFF state and triggers a fresh check before retrying once. Unknown write outcomes are never automatically retried.

Strict mode waits for the synchronous check before displaying the message. The experimental Instant Public post-check mode has been retired. Social posts and comments follow the same OFF-bypass / ON-synchronous-check rule.
