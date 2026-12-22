import { describe, expect, it, vi } from "vitest";

import { DirectConnectorError, readDirectToken, testGithubToken, testVercelToken } from "./direct-connectors.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("direct connector tokens", () => {
  it("refuses an empty, spaced or oversized token", () => {
    expect(() => readDirectToken("")).toThrow(DirectConnectorError);
    expect(() => readDirectToken("abc def")).toThrow(/not valid/);
    expect(() => readDirectToken("x".repeat(9000))).toThrow(/too long/);
    expect(readDirectToken("  ghp_ok  ")).toBe("ghp_ok");
  });

  it("reads the GitHub account and never puts the token in the error", async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.github.com/user");
      expect(String(init?.headers && (init.headers as Record<string, string>).Authorization)).toBe("Bearer ghp_secret");
      return json({ login: "octo", name: "Octo Cat" });
    }) as unknown as typeof fetch;
    await expect(testGithubToken("ghp_secret", fetchImpl)).resolves.toEqual({ login: "octo", name: "Octo Cat" });

    const refused = vi.fn(async () => json({ message: "Bad credentials ghp_secret" }, 401)) as unknown as typeof fetch;
    await expect(testGithubToken("ghp_secret", refused)).rejects.toMatchObject({ status: 401, message: "GitHub did not accept that token." });
    await expect(testGithubToken("ghp_secret", refused)).rejects.not.toThrow(/ghp_secret/);
  });

  it("reads the Vercel user and teams", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url) === "https://api.vercel.com/v2/user") return json({ user: { username: "ada", name: "Ada" } });
      if (String(url) === "https://api.vercel.com/v2/teams") return json({ teams: [{ name: "Acme" }, { slug: "side" }] });
      return json({}, 404);
    }) as unknown as typeof fetch;
    await expect(testVercelToken("vcp_secret", fetchImpl)).resolves.toEqual({ username: "ada", name: "Ada", teams: ["Acme", "side"] });
  });
});
