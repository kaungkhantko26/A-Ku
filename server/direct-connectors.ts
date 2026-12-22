// GitHub and Vercel identity checks for the Apps cards. Security: a token is used only for the outbound request; it is
// never logged, never put in a thrown message, and never returned to a client.
import type { GithubConnectorIdentity, VercelConnectorIdentity } from "../shared/direct-connectors.ts";

export const DIRECT_TOKEN_MAX = 8 * 1024;
const IDENTITY_MS = 15_000;

export class DirectConnectorError extends Error {
  readonly status: 400 | 401 | 403 | 404 | 409 | 502;
  constructor(status: 400 | 401 | 502, message: string) {
    super(message);
    this.status = status;
    this.name = "DirectConnectorError";
  }
}

export function readDirectToken(value: unknown): string {
  if (typeof value !== "string") throw new DirectConnectorError(400, "Paste a token.");
  const token = value.trim();
  if (!token) throw new DirectConnectorError(400, "Paste a token.");
  if (token.length > DIRECT_TOKEN_MAX) throw new DirectConnectorError(400, "That token is too long.");
  if (/\s/.test(token)) throw new DirectConnectorError(400, "That token is not valid.");
  return token;
}

function bearer(token: string): string {
  return `Bearer ${token}`;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function testGithubToken(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GithubConnectorIdentity> {
  let response: Response;
  try {
    response = await fetchImpl("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: bearer(token),
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "A-Ku",
      },
      signal: AbortSignal.timeout(IDENTITY_MS),
    });
  } catch {
    throw new DirectConnectorError(502, "GitHub could not be reached.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new DirectConnectorError(401, "GitHub did not accept that token.");
  }
  if (!response.ok) throw new DirectConnectorError(502, "GitHub could not be reached.");
  const body = record(await readJson(response));
  const login = text(body?.login);
  if (!login) throw new DirectConnectorError(502, "GitHub did not say which account this is.");
  return { login, name: text(body?.name) };
}

export async function testVercelToken(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<VercelConnectorIdentity> {
  const headers = { Authorization: bearer(token) };
  let userResponse: Response;
  try {
    userResponse = await fetchImpl("https://api.vercel.com/v2/user", {
      headers,
      signal: AbortSignal.timeout(IDENTITY_MS),
    });
  } catch {
    throw new DirectConnectorError(502, "Vercel could not be reached.");
  }
  if (userResponse.status === 401 || userResponse.status === 403) {
    throw new DirectConnectorError(401, "Vercel did not accept that token.");
  }
  if (!userResponse.ok) throw new DirectConnectorError(502, "Vercel could not be reached.");
  const userBody = record(await readJson(userResponse));
  const user = record(userBody?.user) ?? userBody;
  const username = text(user?.username) ?? text(user?.email) ?? text(user?.name);
  if (!username) throw new DirectConnectorError(502, "Vercel did not say which account this is.");

  const teams: string[] = [];
  try {
    const teamsResponse = await fetchImpl("https://api.vercel.com/v2/teams", {
      headers,
      signal: AbortSignal.timeout(IDENTITY_MS),
    });
    if (teamsResponse.ok) {
      const teamsBody = record(await readJson(teamsResponse));
      const list = Array.isArray(teamsBody?.teams) ? teamsBody.teams : [];
      for (const item of list) {
        const team = record(item);
        const label = text(team?.name) ?? text(team?.slug);
        if (label) teams.push(label);
      }
    }
  } catch {
    // The account is known; teams are extra.
  }
  return { username, name: text(user?.name), teams };
}
