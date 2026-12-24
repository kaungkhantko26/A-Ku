<p align="center"><img src="build/icon-1024.png" width="104" alt="A Ku octopus icon"></p>
<p align="center"><img src="docs/assets/aku-banner.svg" width="820" alt="A Ku — Your AI workspace, your choice of provider"></p>
<p align="center"><a href="https://github.com/kaungkhantko26/A-Ku/releases/latest">Download A Ku</a> · <a href="https://kaungkhantko26.github.io/A-Ku/website/">Website</a> · <a href="https://github.com/kaungkhantko26/A-Ku/releases">Changelog</a> · <a href="https://github.com/kaungkhantko26/A-Ku/issues">Report an issue</a></p>

A Ku is a personal AI desktop workspace maintained by [kaungkhantko26](https://github.com/kaungkhantko26). Bring your own supported AI account, give each bot a purpose, and keep conversations and workspace files organized on your computer.

## What you can do

| Feature | What it provides |
| --- | --- |
| Choose your AI | ChatGPT Chat, Codex Agent, Claude, OpenCode and other supported providers. Account access and model availability depend on the provider. |
| Separate chat and agent modes | ChatGPT Chat is tool-free; Codex Agent can use the configured file, command and computer capabilities. |
| Personal bots | Custom identities, animated mascots, skills, memory and routines. |
| Connect your tools | Local MCP integration and supported connected apps, with per-bot access controls. |
| English and Burmese | Burmese controls with English fallback for untranslated text. |
| Desktop widgets | Floating clock, notes and checklist panels; import self-contained offline HTML/JavaScript widgets. [Guide](docs/desktop-widgets.md). |
| Desktop maintenance | Shared Mac/Windows startup screen and an app-scoped cache cleaner in Settings → Data. |

## Install and update

Get installers from [GitHub Releases](https://github.com/kaungkhantko26/A-Ku/releases/latest). Choose the macOS DMG for your processor or the Windows x64 installer. Release assets appear after their platform build succeeds.

In-app updates are manual by default: check for updates, download, then choose to install. A source change is available in an installer only after a new release is published.

**Signing status:** current personal builds do not have a verified Windows publisher or Apple Developer ID notarization. macOS builds use an ad-hoc resource signature. These builds may be refused by operating-system security checks; a successful CI build does not establish publisher trust.

## Privacy and storage

Workspace data defaults to `~/.aku`. Cloud AI providers receive the prompts and attachments sent to them; local storage does not make cloud inference private or offline. Review the provider's data policy before sending sensitive material. Saved credentials use the app's existing platform protection where available.

The storage cleaner measures and clears only A Ku's interface HTTP cache. It preserves cookies, sign-ins, chats, bots, settings and uploaded attachments. The separate attachment deletion control can remove saved uploads and is labeled independently.

A Ku's personal build does not require an upstream cloud subscription. A remote MCP relay requires its own deployment. Consumer Muse account messaging is not supported; Muse Code and Meta API integrations are separate products.

## Develop

Requires Node.js 24+, pnpm 10.33.0 and, for macOS native helpers, Xcode.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Run the desktop shell in a second terminal:

```sh
pnpm dev:desktop
```

```sh
pnpm typecheck
pnpm test
```

Read [verification guidance](docs/verification/README.md) before testing server changes. Use an isolated fixture rather than a personal workspace. Platform packaging and release automation live in [.github/workflows](.github/workflows).

## Local MCP

Open **Settings → Import & export → A Ku MCP**, then copy the configuration into a compatible client. Keep A Ku running and recopy the configuration if you move the installed app.

## Attribution

A Ku is derived from [OpenMausBot by Milind Soni](https://github.com/milind-soni/OpenMausBot), under Apache-2.0. Original copyright, LICENSE, NOTICE, and third-party notices remain applicable. The separately licensed enterprise module is not included. A Ku is an independent personal fork; its branding does not imply ownership of upstream code or provider services.
