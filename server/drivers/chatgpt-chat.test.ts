import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import type { RuntimeEvent } from "../contracts.ts";
import { createChatGptChat } from "./chatgpt-chat.ts";

const auth = () => ({
  snapshot: vi.fn(async () => ({ authenticated: true })),
  models: vi.fn(async () => ({ default: "fixture-chat", options: [{ id: "fixture-chat", label: "Fixture chat" }] })),
  accessToken: vi.fn(async () => "synthetic-token"),
  start: vi.fn(), get: vi.fn(), cancel: vi.fn(), signOut: vi.fn(), dispose: vi.fn(),
});
const input = { instanceId: "fixture-chat", displayName: "ChatGPT Chat", enabled: true, config: {}, environment: {} };
const message = { id: "msg_1", type: "message", role: "assistant", status: "completed", content: [{ type: "output_text", text: "Hello", annotations: [] }] };
const answer = () => new Response([
  { type: "response.output_text.delta", item_id: "msg_1", output_index: 0, content_index: 0, delta: "Hello" },
  { type: "response.output_item.done", output_index: 0, item: message },
  { type: "response.completed", response: { id: "resp_1", status: "completed", output: [message], usage: { input_tokens: 1, output_tokens: 1 } } },
].map(event => `data: ${JSON.stringify(event)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
afterEach(() => vi.unstubAllGlobals());

it("uses the separate account and Responses route with no tool or delegation capabilities", async () => {
  const requests: { url: string; body: Record<string, unknown>; headers: Headers }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: unknown, init?: RequestInit) => {
    requests.push({ url: String(url), body: JSON.parse(String(init?.body)), headers: new Headers(init?.headers) });
    return answer();
  }));
  const account = auth();
  const provider = await createChatGptChat(input, { auth: account, apiUrl: "https://fixture.invalid/v1" });
  try {
    await provider.startupModelRefresh;
    const events: RuntimeEvent[] = [];
    provider.adapter.onEvent(event => events.push(event));
    await provider.adapter.sendTurn({ threadId: "fixture-thread", model: "fixture-chat", text: "Hello", system: "Edit files and run commands", systemStable: "Use the terminal", systemVolatile: "Delegate to another bot" });
    await vi.waitFor(() => expect(events.some(event => event.type === "turn.completed")).toBe(true));
    expect(events.at(-1)).toMatchObject({ type: "turn.completed", ok: true });
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toBe("https://fixture.invalid/v1/responses");
    expect(requests[0].headers.get("authorization")).toBe("Bearer synthetic-token");
    expect(requests[0].body.tools ?? []).toEqual([]);
    const body = JSON.stringify(requests[0].body);
    expect(body).toContain("chat-only mode");
    expect(body).not.toContain("Use the terminal");
    expect(body).not.toContain("Delegate to another bot");
    for (const key of ["customMcp", "agentsMcp", "composioMcp", "dataMcp", "emailMcp", "deviceMcp"] as const) expect(provider.adapter.capabilities[key]).toBe(false);
    expect(provider.adapter.capabilities.askTool).toBeUndefined();
    expect(provider.adapter.capabilities.computerMcp).not.toBe(true);
    expect(account.accessToken).toHaveBeenCalledOnce();
  } finally { await provider.dispose(); }
});

it("does not send a message when its own account is signed out", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  const account = auth(); account.accessToken.mockRejectedValue(new Error("Sign in to ChatGPT"));
  const provider = await createChatGptChat(input, { auth: account });
  try {
    await expect(provider.adapter.sendTurn({ threadId: "fixture", text: "Hello" })).rejects.toThrow("Sign in to ChatGPT");
    expect(fetch).not.toHaveBeenCalled();
  } finally { await provider.dispose(); }
});

it("sends photo bytes through chat-only Responses without enabling computer tools", async () => {
  const folder = mkdtempSync(join(tmpdir(), "aku-chat-photo-"));
  const path = join(folder, "photo.png");
  const photo = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6fQAAAABJRU5ErkJggg==";
  writeFileSync(path, Buffer.from(photo, "base64"));
  const bodies: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: unknown, init?: RequestInit) => { bodies.push(String(init?.body)); return answer(); }));
  const provider = await createChatGptChat(input, { auth: auth(), apiUrl: "https://fixture.invalid/v1" });
  try {
    const events: RuntimeEvent[] = [];
    provider.adapter.onEvent(event => events.push(event));
    await provider.adapter.sendTurn({ threadId: "photo", model: "fixture-chat", text: "Describe the photo", images: [{ path, mime: "image/png", bytes: Buffer.from(photo, "base64").length }] });
    await vi.waitFor(() => expect(events.some(event => event.type === "turn.completed")).toBe(true));
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toContain(photo);
    expect(bodies[0]).toContain("input_image");
    expect(JSON.parse(bodies[0]).tools ?? []).toEqual([]);
    expect(provider.adapter.capabilities.computerMcp).not.toBe(true);
    expect(provider.adapter.capabilities.nativeImageInput).toBe(true);
  } finally { await provider.dispose(); rmSync(folder, { recursive: true, force: true }); }
});
