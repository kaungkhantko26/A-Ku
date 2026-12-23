---
name: website
description: "Build or edit a website inside A Ku, preview it, and deploy to the person's Vercel account when requested. Invoke with /website followed by the site brief."
---

# Build a website in A Ku

Treat `/website <brief>` as an instruction to create or edit a working site, not just explain how to build one.

1. Read the person's brief and any supplied examples. Ask only for missing information essential to proceed. Follow their requested language, branding and layout. Use reasonable defaults for an unspecified framework.
2. Look for the existing project first. Keep each website in the bot's shared folder under `sites/<project>/`, so later conversations can continue it. Preserve existing user edits. Record the project folder and deployment URL in that project's README, without credentials.
3. Build the actual files. Use responsive layout, semantic markup, accessible labels and contrast. Keep secret values on the server. Show the person an in-app preview using the available page/preview tools; do not deploy just to create a preview.
4. Run the project's build and relevant checks. Inspect desktop and mobile layouts with the available browser tools. Report real failures and fix them. A tool-free chat model cannot build files or deploy: explain that they need to select Codex Agent or another tool-enabled provider.
5. When Vercel publication is requested, use the connected Vercel tools. If not connected, direct the person to Connect apps → Vercel and its official browser sign-in. The official MCP endpoint is https://mcp.vercel.com. Do not ask them to paste passwords, tokens or browser cookies into chat. Use only the permissions granted by the official connection.
6. Confirm the intended Vercel team and project from existing context or ask if ambiguous. Use a preview deployment unless production is explicitly requested. Preserve the app's tool approvals. Do not overwrite another project or modify domains without authorization.
7. Deploy only the intended project and required output. Never publish unrelated workspace files or private chat data. Inspect deployment status and logs; fix failures and retry within the original scope. Do not call a queued or failed deployment successful.
8. Return the verified live or preview link, project location and short validation result. If authentication, permissions or billing blocks deployment, retain the finished project and state the exact missing step.

Vercel's current official integration documentation: https://vercel.com/docs/agent-resources/vercel-mcp
