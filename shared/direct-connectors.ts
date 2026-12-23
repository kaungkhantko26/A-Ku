/** Official hosted MCP addresses for the Apps cards that connect without the catalog connection service. */
export const GITHUB_MCP_URL = "https://api.githubcopilot.com/mcp";
export const VERCEL_MCP_URL = "https://mcp.vercel.com";

export const DIRECT_CONNECTOR_IDS = ["github", "vercel"] as const;
export type DirectConnectorId = (typeof DIRECT_CONNECTOR_IDS)[number];

export const DIRECT_CONNECTOR_URL: Record<DirectConnectorId, string> = {
  github: GITHUB_MCP_URL,
  vercel: VERCEL_MCP_URL,
};

export function isDirectConnectorId(value: string): value is DirectConnectorId {
  return (DIRECT_CONNECTOR_IDS as readonly string[]).includes(value);
}

/** Same origin and path, ignoring a trailing slash; a query, hash or userinfo is a different server. */
export function sameMcpAddress(left: string, right: string): boolean {
  let a: URL;
  let b: URL;
  try {
    a = new URL(left);
    b = new URL(right);
  } catch {
    return false;
  }
  if (a.search || b.search || a.hash || b.hash || a.username || b.username || a.password || b.password) return false;
  const path = (url: URL) => url.pathname.replace(/\/$/, "") || "/";
  return a.origin === b.origin && path(a) === path(b);
}

export interface GithubConnectorIdentity {
  login: string;
  name: string | null;
}

export interface VercelConnectorIdentity {
  username: string;
  name: string | null;
  teams: string[];
}

export type DirectConnectorIdentity = GithubConnectorIdentity | VercelConnectorIdentity;

/** What the Apps card may show: never a token. */
export interface DirectConnectorStatus {
  id: DirectConnectorId;
  connected: boolean;
  enabled: boolean;
  configured: boolean;
  server: string | null;
  identity: DirectConnectorIdentity | null;
  error: string | null;
  needsSignIn: boolean;
}
