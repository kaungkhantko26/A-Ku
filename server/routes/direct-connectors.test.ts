import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AppConfig } from "../config.ts";
import { customMcpServers } from "../config.ts";
import { json, readBody } from "../harness/http.ts";
import { createMcpConfig } from "../host/mcp-config.ts";
import { McpOAuthManager } from "../mcp-oauth.ts";
import { listMcpServers } from "../mcp-registry.ts";
import { startFakeHttpMcp, type FakeHttpMcp } from "../testing/fake-http-mcp-server.ts";
import { DATA_DIR } from "../config.ts";
import { join } from "node:path";
import { createDirectConnectorRoutes } from "./direct-connectors.ts";
import { dispatchRoutes } from "./table.ts";

let server: Server | undefined;
let mcp: FakeHttpMcp | undefined;
afterEach(async () => {
  const active = server;
  server = undefined;
  if (active) await new Promise<void>((resolve, reject) => active.close((error) => error ? reject(error) : resolve()));
  await mcp?.close();
  mcp = undefined;
});

async function serve(options: { fetchImpl: typeof fetch; githubToken?: string | null; mcpUrl: string }) {
  const cfg: Pick<AppConfig, "mcpServers" | "postiz"> = { mcpServers: {} };
  let busy = false;
  const mcpOAuth = new McpOAuthManager({ file: join(DATA_DIR, "direct-connector-oauth.json") });
  const teamConnections = { personMcp: () => [] as string[], people: {} as never };
  const mcpServerResponse = () => ({ servers: listMcpServers(cfg.mcpServers) });
  const sessions = { isLive: () => true };
  const config = createMcpConfig({
    cfg, sessions, mcpOAuth, teamConnections,
    cloudHome: null,
    fallbackPublicUrl: null,
    mcpConfigBusy: { get: () => busy, set: (value) => { busy = value; } },
    mcpServerResponse,
    mcpPolicyRefusal: () => undefined,
    persistMcpServers: (next) => { cfg.mcpServers = next; },
    savedCustomDomain: () => null,
    changed: () => {},
  });
  const remembered: string[] = [];
  const route = createDirectConnectorRoutes({
    cfg,
    config,
    mcpServerResponse,
    githubToken: async () => options.githubToken ?? null,
    fetchImpl: options.fetchImpl,
    remember: (token) => { remembered.push(token); },
    urls: { github: options.mcpUrl, vercel: options.mcpUrl },
  });
  const active = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    await dispatchRoutes([route], {
      req, res, url, path: url.pathname, method: req.method ?? "GET",
      auth: { kind: "loopback", scopes: ["admin", "client"] }, json, readBody,
    });
  });
  server = active;
  await new Promise<void>((ready) => active.listen(0, "127.0.0.1", ready));
  const base = `http://127.0.0.1:${(active.address() as AddressInfo).port}`;
  return { cfg, remembered, base };
}

describe("direct connector routes", () => {
  it("connects GitHub from a token, keeps the token out of every answer, and gives bots the MCP server", async () => {
    mcp = await startFakeHttpMcp({ requireHeader: { name: "authorization", value: "Bearer ghp_secret" } });
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url) === "https://api.github.com/user") return new Response(JSON.stringify({ login: "octo", name: "Octo" }), { status: 200 });
      return new Response("no", { status: 404 });
    }) as unknown as typeof fetch;
    const route = await serve({ fetchImpl, mcpUrl: mcp.url });
    const connected = await fetch(`${route.base}/api/connectors/direct/github/connect`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: "ghp_secret" }),
    });
    const body = await connected.json() as Record<string, unknown>;
    expect(connected.status).toBe(200);
    expect(JSON.stringify(body)).not.toContain("ghp_secret");
    expect(body).toMatchObject({ id: "github", connected: true, identity: { login: "octo", name: "Octo" } });
    expect(route.remembered).toEqual(["ghp_secret"]);
    const listed = await (await fetch(`${route.base}/api/connectors/direct`)).json() as { connectors: { github: { identity: { login: string } } } };
    expect(JSON.stringify(listed)).not.toContain("ghp_secret");
    expect(listed.connectors.github.identity.login).toBe("octo");
    expect(customMcpServers(route.cfg as AppConfig, undefined, "bot-1")).toMatchObject({
      github: { type: "http", url: mcp.url, headers: { Authorization: "Bearer ghp_secret" } },
    });
  });

  it("connects GitHub from the existing sign-in without a pasted token", async () => {
    mcp = await startFakeHttpMcp({ requireHeader: { name: "authorization", value: "Bearer gho_cli" } });
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url) === "https://api.github.com/user") return new Response(JSON.stringify({ login: "cli-user" }), { status: 200 });
      return new Response("no", { status: 404 });
    }) as unknown as typeof fetch;
    const route = await serve({ fetchImpl, githubToken: "gho_cli", mcpUrl: mcp.url });
    const connected = await fetch(`${route.base}/api/connectors/direct/github/connect`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ useSignIn: true }),
    });
    const body = await connected.json() as Record<string, unknown>;
    expect(connected.status).toBe(200);
    expect(JSON.stringify(body)).not.toContain("gho_cli");
    expect(body).toMatchObject({ connected: true, identity: { login: "cli-user" } });
  });

  it("tests a Vercel token, shows the account and teams, and refuses a bad token", async () => {
    mcp = await startFakeHttpMcp({ requireHeader: { name: "authorization", value: "Bearer vcp_ok" } });
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      const auth = String((init?.headers as Record<string, string> | undefined)?.Authorization ?? "");
      if (auth.includes("vcp_bad")) return new Response("no", { status: 401 });
      if (String(url) === "https://api.vercel.com/v2/user") return new Response(JSON.stringify({ user: { username: "ada", name: "Ada" } }), { status: 200 });
      if (String(url) === "https://api.vercel.com/v2/teams") return new Response(JSON.stringify({ teams: [{ name: "Acme" }] }), { status: 200 });
      return new Response("no", { status: 404 });
    }) as unknown as typeof fetch;
    const route = await serve({ fetchImpl, mcpUrl: mcp.url });
    const refused = await fetch(`${route.base}/api/connectors/direct/vercel/connect`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: "vcp_bad" }),
    });
    expect(refused.status).toBe(401);
    expect(JSON.stringify(await refused.json())).not.toContain("vcp_bad");

    const connected = await fetch(`${route.base}/api/connectors/direct/vercel/connect`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: "vcp_ok" }),
    });
    const body = await connected.json() as Record<string, unknown>;
    expect(connected.status).toBe(200);
    expect(JSON.stringify(body)).not.toContain("vcp_ok");
    expect(body).toMatchObject({ id: "vercel", connected: true, identity: { username: "ada", teams: ["Acme"] } });

    const tested = await fetch(`${route.base}/api/connectors/direct/vercel/test`, { method: "POST" });
    expect(tested.status).toBe(200);
    expect(JSON.stringify(await tested.json())).not.toContain("vcp_ok");

    const gone = await fetch(`${route.base}/api/connectors/direct/vercel/disconnect`, { method: "POST" });
    expect(gone.status).toBe(200);
    expect(route.cfg.mcpServers).toEqual({});
  });
});
