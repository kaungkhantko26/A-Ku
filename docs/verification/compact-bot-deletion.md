# Delete a bot from the compact editor

A Ku 0.1.229 exposes **Delete bot** in the compact bot profile editor, below **More settings**. It uses the existing confirmation text and server deletion path.

Open a bot's profile/editor, choose **Delete bot**, read what will be removed, then choose **Delete bot** again to confirm. **Cancel** returns to the editor without saving edits or deleting anything. The confirmation names the bot and warns that its conversations, files, memory, automations and owned desktop are permanently removed; shared department desktops remain.

The action is available only after owner/admin permission is confirmed. The main helper and read-only bots are protected. Permission and bot protection are checked again when confirming, and the server retains its existing authorization checks. API failures do not optimistically remove the bot from the list.

## Verification

Use disposable data only; never delete a personal bot as a test.

```sh
pnpm exec vitest run src/components/BotSettingsDialog.simple.test.ts -t 'compact bot deletion'
pnpm exec vitest run src/components/CompactBotIdentity.test.ts src/components/ArchivedBotsPanel.test.ts
pnpm exec vitest run server/delete-bot-memory.e2e.test.ts
pnpm typecheck
```

The UI regressions cover Cancel, confirmed deletion, protected/read-only bots, permission changes, confirmation layering above the compact editor, and English/Burmese action labels. The server test creates a temporary workspace and verifies memory cleanup. No personal bots or conversations are used.

Repository-wide lint currently reports seven existing failures in `scripts/verify-desktop-widgets.mjs`, `website/app.js`, and `website/releases.js`. The changed component and test files pass their focused lint check.
