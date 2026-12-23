# A Ku website

A single-page static site for the [A Ku](https://github.com/kaungkhantko26/A-Ku) repository — a calm, local-first AI desktop workspace. The design language follows [mausbot.com](https://mausbot.com): sticky blurred header, outlined giant echo wordmark, floating logo cards, an illustrated app mock with a scripted preview, bento feature cards, terminal/code cards, FAQ accordion and footer columns.

Content, links and facts are taken from the A-Ku repo README, `A-KU.md`, release notes and docs: A Ku is a personal fork of OpenMausBot (Apache-2.0), it has no cloud account or billing, it supports ChatGPT Chat, Codex Agent, Claude, OpenCode, Muse Code (Meta Model API), OpenRouter, Ollama/local LLM, and မြန်မာ with English fallback.

## Files

- `index.html` — the page: header, hero (echo wordmark, rotating tagline word, flyer logos), app mock with a scripted "Try the scripted preview", bento features, "Your machine" (127.0.0.1 / ~/.aku / A Ku MCP), job tabs, "Free. Personal. Yours." plan cards, 4-step get started, FAQ, community, footer.
- `styles.css` — all styling; design tokens in `:root` / `html.dark` (light: white bg, ink text, red accent `#e02424` with a white/blush gradient; dark: burgundy gradient, off-white text, coral `#ff6b6b`, matching the A Ku app icon).
- `app.js` — theme toggle (localStorage `aku-theme`), mobile nav, hero wordmark hop, rotating tagline word, scripted app preview, job tabs, scroll reveal.
- `assets/` — app icon (official PNGs from the A-Ku repo), Inter variable font (self-hosted, OFL), and `og.png` (Open Graph image).

## Run locally

Any static server works, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. No build step. The page also works from `file://` for the HTML/CSS, but the self-hosted font is loaded via HTTP, so use a server for full styling.

## Deploy

Drop the folder anywhere static is served (GitHub Pages, Netlify, Cloudflare Pages). Update the `og:image` and the footer attribution when publishing elsewhere.

## Reusable skill

The reusable skill that describes how to build this kind of site for any product repo lives in the skills library (see `mausbot-style-landing-site`).

## Live releases and changelog

The site reads published stable releases from the public GitHub Releases API on page load and every five minutes while visible. Version labels, platform-specific download links, and the five latest changelog entries update without redeploying the site. Release notes are rendered as text, not executable HTML. If GitHub is unavailable or rate-limited, existing links still open GitHub Releases.

## Vercel

Import `kaungkhantko26/A-Ku` into your Vercel account. Select **Other** as the framework and **website** as the Root Directory. No build command is needed; the output directory is `.`. The folder includes `vercel.json`. The current website publishing branch is `fuller/website`; use that as the production branch until the website PR is merged into `main`.
