# A Ku

A personal, local-first AI desktop workspace by [kaungkhantko26](https://github.com/kaungkhantko26).

Connect your own ChatGPT Chat, Codex Agent, Claude, OpenCode, Meta Model API/Muse Code and other supported providers in **Settings → AI**. Provider sign-in uses each provider's official authorization flow. A Ku does not require a MausBot Cloud subscription, and the personal desktop build does not show upstream cloud-account or billing offers.

The built-in A Ku assistant uses the A Ku icon and identity. Existing default assistants named MausBot are renamed on startup, without losing their conversations or overwriting custom names. Burmese is available as မြန်မာ; common controls are translated and other text falls back to English.

## Personal chat modes

The model menu has separate **Codex Agent** and **ChatGPT Chat** choices. Codex keeps its file, command and tool capabilities. ChatGPT Chat uses the separately authorized ChatGPT account and Responses API with no tools, terminal, computer control or bot delegation. Existing native Codex bot selections are preserved. Account-specific model availability and provider limits still apply.

The personal desktop sidebar shows the A Ku assistant and bot list, with search/create controls and account/connect-app controls. Inbox, Everyone, Recent conversations and Main thread rows are hidden; existing conversations remain stored.

### Consumer Muse account

The personal assistant at [muse.ai](https://muse.ai) is separate from Meta Model API and Muse Code. A Ku currently has no consumer Muse account connection or ability to receive replies from that assistant. The published [Muse Connector Platform](https://platform.muse.ai/docs) documents Muse calling external services, rather than external applications calling a personal Muse conversation. A supported authorization and messaging API is required to add this provider.

## Development

Requires Node 24 or newer, pnpm 10.33.0, and Xcode for macOS native helpers.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm dev:desktop
```

## macOS build

```sh
OPENMAUSBOT_CUA_ARCHES=arm64 OPENMAUSBOT_CUA_ARCHES_PARTIAL=1 CSC_IDENTITY_AUTO_DISCOVERY=false pnpm package:mac
```

Installers appear in `release/`. Local builds are unsigned and not notarized. Desktop widgets need an Apple team signature and App Group. Runtime components are pinned and verified by the packaging scripts. Workspace data defaults to `~/.aku`.

A Ku retains the macOS Keychain for saved credential protection. An unsigned build may ask for Keychain access after an update.

## Attribution

A Ku is derived from [OpenMausBot by Milind Soni](https://github.com/milind-soni/OpenMausBot), under Apache-2.0. Original copyright, LICENSE, NOTICE, and third-party notices remain applicable. The separately licensed enterprise module is not included. A Ku is an independent personal fork; its branding does not imply ownership of upstream code or provider services.

## Local A Ku MCP

In **Settings → Import & export → A Ku MCP**, copy the configuration into Claude Desktop or Cursor's MCP settings. The server is named `a-ku`, runs from the installed app, and connects only to A Ku's local workspace. Keep A Ku open. Recopy the configuration after moving the app to another folder.

The personal build no longer registers automatically with the upstream hosted MCP/connected-apps relay. A public MCP URL needs an independently deployed relay and domain; changing the displayed hostname cannot create that service. Existing own-key connections remain available. A relay can be explicitly configured for self-hosting.

## Windows installer

GitHub Actions → **Windows installer** builds the Windows x64 `.exe` on pushes to `main`, pull requests, or a manual run. Download **A-Ku-Windows-x64** from a successful run and extract the installer. Windows builds are unsigned and may show an unknown-publisher prompt. A successful Windows build is required before distributing the installer.
