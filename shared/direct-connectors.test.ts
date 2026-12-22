import { describe, expect, it } from "vitest";

import { GITHUB_MCP_URL, VERCEL_MCP_URL, isDirectConnectorId, sameMcpAddress } from "./direct-connectors.ts";

describe("direct connector addresses", () => {
  it("treats a trailing slash as the same server and rejects a look-alike", () => {
    expect(sameMcpAddress(GITHUB_MCP_URL, `${GITHUB_MCP_URL}/`)).toBe(true);
    expect(sameMcpAddress(VERCEL_MCP_URL, `${VERCEL_MCP_URL}/`)).toBe(true);
    expect(sameMcpAddress(GITHUB_MCP_URL, "https://api.githubcopilot.com.evil.test/mcp")).toBe(false);
    expect(sameMcpAddress(GITHUB_MCP_URL, `${GITHUB_MCP_URL}?token=secret`)).toBe(false);
    expect(isDirectConnectorId("github")).toBe(true);
    expect(isDirectConnectorId("slack")).toBe(false);
  });
});
