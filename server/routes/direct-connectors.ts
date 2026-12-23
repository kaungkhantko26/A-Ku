// GitHub and Vercel cards on Apps: identity tests and MCP wiring. No answer ever carries a token.
import {
  DIRECT_CONNECTOR_URL,
  isDirectConnectorId,
  sameMcpAddress,
  type DirectConnectorId,
  type DirectConnectorIdentity,
  type DirectConnectorStatus,
} from "../../shared/direct-connectors.ts";
import type { AppConfig } from "../config.ts";
import { DirectConnectorError, readDirectToken, testGithubToken, testVercelToken } from "../direct-connectors.ts";
import type { McpConfig } from "../host/mcp-config.ts";
import { isRemoteMcpServer, parseMcpServerMutation, parseStoredMcpServer, type StoredMcpServer } from "../mcp-registry.ts";
import type { McpProbeResult } from "../mcp-probe.ts";
import { fromBrowser, isSameOrigin, ownerOrAdmin } from "../request-auth.ts";
import { PASS, type RouteHandler } from "./table.ts";

const TOKEN_BODY_MAX = 8 * 1024;
const PATH = "/api/connectors/direct";

export interface DirectConnectorRouteDeps {
  cfg: Pick<AppConfig, "mcpServers">;
  config: Pick<McpConfig, "add" | "replace" | "setEnabled" | "remove" | "test">;
  mcpServerResponse(): { servers: readonly { name: string; enabled: boolean; url?: string; headerKeys?: readonly string[]; auth?: string }[] };
  githubToken(audience?: string | null): Promise<string | null>;
  fetchImpl?: typeof fetch;
  remember?(token: string): void;
  urls?: Partial<Record<DirectConnectorId, string>>;
}

function listedServers(cfg: Pick<AppConfig, "mcpServers">): Array<{ name: string; server: StoredMcpServer }> {
  const out: Array<{ name: string; server: StoredMcpServer }> = [];
  for (const [name, raw] of Object.entries(cfg.mcpServers ?? {})) {
    const parsed = parseStoredMcpServer(name, raw);
    if (parsed.ok) out.push({ name, server: parsed.server });
  }
  return out;
}

function connectorUrl(id: DirectConnectorId, deps: DirectConnectorRouteDeps): string {
  return deps.urls?.[id] ?? DIRECT_CONNECTOR_URL[id];
}

function serverFor(id: DirectConnectorId, cfg: Pick<AppConfig, "mcpServers">, deps: DirectConnectorRouteDeps) {
  return listedServers(cfg).find((entry) => isRemoteMcpServer(entry.server) && sameMcpAddress(entry.server.url, connectorUrl(id, deps)));
}

function headerToken(server: StoredMcpServer): string | null {
  if (!isRemoteMcpServer(server)) return null;
  const value = Object.entries(server.headers).find(([name]) => name.toLowerCase() === "authorization")?.[1];
  if (!value) return null;
  return value.replace(/^Bearer\s+/i, "").trim() || null;
}

function nextName(id: DirectConnectorId, cfg: Pick<AppConfig, "mcpServers">): string {
  const taken = new Set(Object.keys(cfg.mcpServers ?? {}));
  let name: string = id;
  for (let suffix = 2; taken.has(name); suffix++) name = `${id}-${suffix}`;
  return name;
}

async function identityOf(
  id: DirectConnectorId,
  token: string,
  fetchImpl: typeof fetch,
): Promise<DirectConnectorIdentity> {
  return id === "github" ? testGithubToken(token, fetchImpl) : testVercelToken(token, fetchImpl);
}

function statusOf(
  id: DirectConnectorId,
  deps: DirectConnectorRouteDeps,
  identity: DirectConnectorIdentity | null,
  error: string | null,
): DirectConnectorStatus {
  const found = serverFor(id, deps.cfg, deps);
  const listing = found ? deps.mcpServerResponse().servers.find((server) => server.name === found.name) : undefined;
  const configured = Boolean(found && isRemoteMcpServer(found.server) && (headerToken(found.server) || listing?.auth === "signed-in"));
  const enabled = Boolean(found?.server.enabled);
  const needsSignIn = listing?.auth === "needs-sign-in";
  const connected = Boolean(configured && enabled && !needsSignIn);
  return {
    id,
    connected,
    enabled,
    configured,
    server: found?.name ?? null,
    identity,
    error,
    needsSignIn,
  };
}

export function createDirectConnectorRoutes(deps: DirectConnectorRouteDeps): RouteHandler {
  const fetchImpl = deps.fetchImpl ?? fetch;
  return async ({ req, res, path, method, auth, json, readBody }) => {
    if (path !== PATH && !path.startsWith(`${PATH}/`)) return PASS;
    res.setHeader("cache-control", "no-store");
    if (!ownerOrAdmin(auth)) {
      return json(res, 403, { error: "Only the owner or an admin of this server can connect apps." });
    }
    if (method !== "GET" && fromBrowser(req) && !isSameOrigin(req)) return json(res, 403, { error: "forbidden: cross-origin request" });

    if (method === "GET" && path === PATH) {
      const connectors = await Promise.all((["github", "vercel"] as const).map((id) => readStatus(id, deps, fetchImpl)));
      return json(res, 200, { connectors: Object.fromEntries(connectors.map((item) => [item.id, item])) });
    }

    const match = /^\/api\/connectors\/direct\/(github|vercel)(?:\/(test|connect|disconnect))?$/.exec(path);
    if (!match || !isDirectConnectorId(match[1]!)) return json(res, 404, { error: "not found" });
    const id = match[1];
    const action = match[2] ?? null;

    try {
      if (method === "GET" && action === null) return json(res, 200, await readStatus(id, deps, fetchImpl));
      if (method === "POST" && action === "test") return json(res, 200, await testConnector(id, deps, fetchImpl));
      if (method === "POST" && action === "connect") {
        const body = await readBody(req, TOKEN_BODY_MAX).catch(() => null) as { token?: unknown; useSignIn?: unknown } | null;
        return json(res, 200, await connectConnector(id, body, deps, fetchImpl));
      }
      if (method === "POST" && action === "disconnect") return json(res, 200, await disconnectConnector(id, deps));
      return json(res, 405, { error: "method not allowed" });
    } catch (cause) {
      if (cause instanceof DirectConnectorError) return json(res, cause.status, { error: cause.message });
      throw cause;
    }
  };
}

async function readStatus(id: DirectConnectorId, deps: DirectConnectorRouteDeps, fetchImpl: typeof fetch): Promise<DirectConnectorStatus> {
  const found = serverFor(id, deps.cfg, deps);
  const token = found ? headerToken(found.server) : null;
  if (!token) return statusOf(id, deps, null, null);
  try {
    return statusOf(id, deps, await identityOf(id, token, fetchImpl), null);
  } catch (cause) {
    const error = cause instanceof DirectConnectorError ? cause.message : `${id === "github" ? "GitHub" : "Vercel"} could not be reached.`;
    return statusOf(id, deps, null, error);
  }
}

async function tokenFor(
  id: DirectConnectorId,
  body: { token?: unknown; useSignIn?: unknown } | null,
  deps: DirectConnectorRouteDeps,
): Promise<string> {
  if (typeof body?.token === "string" && body.token.trim()) return readDirectToken(body.token);
  if (id === "github" && body?.useSignIn === true) {
    const token = await deps.githubToken("owner");
    if (!token) throw new DirectConnectorError(400, "GitHub is not signed in on this computer.");
    return token;
  }
  const found = serverFor(id, deps.cfg, deps);
  const saved = found ? headerToken(found.server) : null;
  if (saved) return saved;
  throw new DirectConnectorError(400, id === "github" ? "Paste a GitHub token, or sign in to GitHub first." : "Paste a Vercel token.");
}

async function connectConnector(
  id: DirectConnectorId,
  body: { token?: unknown; useSignIn?: unknown } | null,
  deps: DirectConnectorRouteDeps,
  fetchImpl: typeof fetch,
): Promise<DirectConnectorStatus & { servers: unknown }> {
  const token = await tokenFor(id, body, deps);
  deps.remember?.(token);
  const identity = await identityOf(id, token, fetchImpl);
  const found = serverFor(id, deps.cfg, deps);
  const name = found?.name ?? nextName(id, deps.cfg);
  const parsed = parseMcpServerMutation(name, {
    type: "http",
    url: connectorUrl(id, deps),
    headers: { Authorization: `Bearer ${token}` },
    enabled: false,
  }, found?.server);
  if (!parsed.ok) throw new DirectConnectorError(400, parsed.error);
  const written = found ? deps.config.replace(name, parsed.server) : deps.config.add(name, parsed.server);
  if (!("body" in written)) throw new DirectConnectorError(written.status === 401 ? 401 : 400, written.error);

  const probe = await deps.config.test(name, { signal: AbortSignal.timeout(30_000) });
  const result = "body" in probe ? probe.body as McpProbeResult : { ok: false as const, error: probe.error };
  if (result.ok) {
    const enabled = deps.config.setEnabled(name, true);
    if (!("body" in enabled)) throw new DirectConnectorError(400, enabled.error);
    return { ...statusOf(id, deps, identity, null), servers: enabled.body.servers };
  }
  if (result.auth === "required") {
    return { ...statusOf(id, deps, identity, null), needsSignIn: true, servers: deps.mcpServerResponse().servers };
  }
  const reason = result.error || `${id === "github" ? "GitHub" : "Vercel"} tools could not be loaded.`;
  return { ...statusOf(id, deps, identity, reason), servers: deps.mcpServerResponse().servers };
}

async function testConnector(
  id: DirectConnectorId,
  deps: DirectConnectorRouteDeps,
  fetchImpl: typeof fetch,
): Promise<DirectConnectorStatus & { tools?: McpProbeResult }> {
  const found = serverFor(id, deps.cfg, deps);
  if (!found) throw new DirectConnectorError(400, `${id === "github" ? "GitHub" : "Vercel"} is not connected.`);
  const token = headerToken(found.server) ?? (id === "github" ? await deps.githubToken("owner") : null);
  if (!token && deps.mcpServerResponse().servers.find((server) => server.name === found.name)?.auth !== "signed-in") {
    throw new DirectConnectorError(400, `${id === "github" ? "GitHub" : "Vercel"} is not connected.`);
  }
  const identity = token ? await identityOf(id, token, fetchImpl) : null;
  const probe = await deps.config.test(found.name, { signal: AbortSignal.timeout(30_000) });
  const result = "body" in probe ? probe.body as McpProbeResult : { ok: false as const, error: probe.error };
  if (!result.ok) {
    return { ...statusOf(id, deps, identity, result.error), needsSignIn: result.auth === "required", tools: result };
  }
  if (!found.server.enabled) {
    const enabled = deps.config.setEnabled(found.name, true);
    if (!("body" in enabled)) throw new DirectConnectorError(400, enabled.error);
  }
  return { ...statusOf(id, deps, identity, null), tools: result };
}

async function disconnectConnector(id: DirectConnectorId, deps: DirectConnectorRouteDeps): Promise<DirectConnectorStatus & { servers: unknown }> {
  const found = serverFor(id, deps.cfg, deps);
  if (found) {
    const removed = deps.config.remove(found.name);
    if (!("body" in removed) && removed.status !== 404) throw new DirectConnectorError(400, removed.error);
  }
  return { ...statusOf(id, deps, null, null), servers: deps.mcpServerResponse().servers };
}
