import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, it } from "vitest";

import { launchVerificationServer } from "../scripts/control-omb.ts";
import { isTitleCall } from "./testing/title-call.ts";

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

async function fakeOpenRouter() {
  const chats: Array<{ model?: string }> = [];
  const server = createServer(async (request, response) => {
    let data = "";
    for await (const part of request) data += part.toString();
    const path = request.url ?? "";
    const json = (body: unknown, status = 200) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    };
    if (path === "/api/v1/models" || path === "/models") {
      return json({ data: [{ id: "openai/gpt-4o-mini", name: "GPT-4o mini" }, { id: "qwen/qwen3-8b", name: "Qwen3 8B" }] });
    }
    if (path === "/api/v1/key" || path === "/key") return json({ data: { is_free_tier: false } });
    if (path === "/api/v1/chat/completions" || path === "/chat/completions") {
      if (isTitleCall(data)) { response.writeHead(500).end(); return; }
      chats.push(JSON.parse(data) as { model?: string });
      response.writeHead(200, { "content-type": "text/event-stream" });
      response.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: "pong" }, finish_reason: "stop" }] })}\n\n`);
      return response.end("data: [DONE]\n\n");
    }
    json({ error: "not found" }, 404);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  servers.push(server);
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`, chats };
}

it("lists OpenRouter models and lets two bots share the same connection", async () => {
  const router = await fakeOpenRouter();
  const fixture = await launchVerificationServer({ OMB_OPENROUTER_URL: router.url });
  const api = async (method: string, path: string, body?: unknown, expected = 200) => {
    const response = await fetch(fixture.info.url + path, {
      method,
      headers: { "content-type": "application/json", origin: fixture.info.url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json() as {
      instances?: Array<{ instanceId: string; snapshot?: { state: string }; models?: { options: Array<{ id: string }> } }>;
      bot?: { id: string };
      bots?: Array<{ id: string; busy?: boolean; modelSelection?: { instanceId: string; model: string }; messages: Array<{ text?: string }> }>;
    };
    expect(response.status, JSON.stringify(result)).toBe(expected);
    return result;
  };
  try {
    await api("PUT", "/api/config", { openrouter: { key: "sk-or-v1-fixture-not-a-real-key" } });
    await api("POST", "/api/instances/openrouter/refresh-models");
    const listed = await api("GET", "/api/instances?fresh=1");
    const engine = listed.instances?.find((instance) => instance.instanceId === "openrouter");
    expect(engine).toMatchObject({ snapshot: { state: "available" } });
    expect(engine?.models?.options.map((option) => option.id)).toEqual(expect.arrayContaining(["openai/gpt-4o-mini", "qwen/qwen3-8b"]));

    const first = (await api("POST", "/api/bots", { name: "Router A", modelSelection: { instanceId: "openrouter", model: "openai/gpt-4o-mini" } }, 201)).bot;
    const second = (await api("POST", "/api/bots", { name: "Router B", modelSelection: { instanceId: "openrouter", model: "qwen/qwen3-8b" } }, 201)).bot;
    await api("POST", `/api/bots/${first!.id}/messages`, { text: "Reply with pong" }, 202);
    await api("POST", `/api/bots/${second!.id}/messages`, { text: "Reply with pong" }, 202);
    await expect.poll(async () => {
      const bots = (await api("GET", "/api/bots")).bots ?? [];
      return bots.filter((bot) => (bot.id === first!.id || bot.id === second!.id) && !bot.busy && bot.messages.some((message) => message.text === "pong")).length;
    }, { timeout: 20_000 }).toBe(2);
    expect(router.chats.map((chat) => chat.model).sort()).toEqual(["openai/gpt-4o-mini", "qwen/qwen3-8b"]);
    const bots = (await api("GET", "/api/bots")).bots ?? [];
    expect(bots.find((bot) => bot.id === first!.id)?.modelSelection).toEqual({ instanceId: "openrouter", model: "openai/gpt-4o-mini" });
    expect(bots.find((bot) => bot.id === second!.id)?.modelSelection).toEqual({ instanceId: "openrouter", model: "qwen/qwen3-8b" });
  } finally {
    await fixture.close();
  }
}, 60_000);
