# Contributing to A Ku

A Ku is maintained by [kaungkhantko26](https://github.com/kaungkhantko26). Please open issues and pull requests in [this repository](https://github.com/kaungkhantko26/A-Ku).

## Report a problem

[Open an issue](https://github.com/kaungkhantko26/A-Ku/issues/new) with your operating system, A Ku version, steps to reproduce, and the expected and actual results. Remove account details, access tokens, pairing links and personal conversations from screenshots and logs.

## Set up development

Use Node.js 24 or newer and pnpm 10.33.0. Native macOS helpers require Xcode.

```sh
git clone https://github.com/kaungkhantko26/A-Ku.git
cd A-Ku
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm dev:desktop` in another terminal for the desktop shell. See [README](README.md) for installation and signing limitations.

## Submit a change

1. Create a focused branch from `main`.
2. Follow [AGENTS.md](AGENTS.md) and [DESIGN.md](DESIGN.md).
3. Use [isolated verification fixtures](docs/verification/README.md). Never test changes against a personal workspace.
4. Run the checks relevant to the change, including `pnpm typecheck`, and document any failures or unverified behavior.
5. Open a pull request describing the problem, the result and validation. Include screenshots for visual changes, using fictional data.

Changes reach releases after review, required checks and successful platform packaging. A source change alone does not publish an installer.

## License and attribution

A Ku is an independent fork of OpenMausBot. Preserve [LICENSE](LICENSE), [NOTICE](NOTICE), original copyright notices and applicable third-party licenses. A Ku branding does not change ownership of upstream contributions or provider services.
