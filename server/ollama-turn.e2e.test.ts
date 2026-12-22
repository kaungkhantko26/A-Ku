import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, it } from "vitest";

import { launchVerificationServer } from "../scripts/control-omb.ts";

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

async function fakeOllama(options: { models?: Array<{ name: string }>; chat?: boolean } = {}) {
  const models = options.models ?? [{ name: "llama3.2:latest" }];
  const chats: unknown[] = [];
  const server = createServer(async (request, response) => {
    let data = "";
    for await (const part of request) data += part.toString();
    const path = request.url ?? "";
    const json = (body: unknown, status = 200) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    };
    if (path === "/api/tags") return json({ models: models.map((model) => ({ ...model, details: { family: "llama", parameter_size: "3B" } })) });
    if (path === "/api/version") return json({ version: "0.12.6" });
    if (path === "/api/show") return json({ capabilities: ["completion", "tools"], model_info: { "llama.context_length": 8192 } });
    if (path === "/api/ps") return json({ models: [] });
    if (path === "/api/create") return json({ status: "success" });
    if (path === "/v1/models") return json({ data: models.map((model) => ({ id: model.name })) });
    if (path === "/v1/chat/completions") {
      chats.push(JSON.parse(data));
      if (options.chat === false) return json({ error: { message: "unavailable" } }, 503);
      response.writeHead(200, { "content-type": "text/event-stream" });
      response.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: "pong" }, finish_reason: "stop" }] })}\n\n`);
      return response.end("data: [DONE]\n\n");
    }
    json({ error: "not found" }, 404);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  servers.push(server);
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, chats };
}

it("discovers a local Ollama, lists its models, and runs a turn", async () => {
  const ollama = await fakeOllama();
  const fixture = await launchVerificationServer({ OLLAMA_HOST: ollama.url.replace("http://", "") });
  const api = async (method: string, path: string, body?: unknown, expected = 200) => {
    const response = await fetch(fixture.info.url + path, {
      method,
      headers: { "content-type": "application/json", origin: fixture.info.url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json() as {
      status?: { state: string; models: Array<{ name: string }> };
      instances?: Array<{ instanceId: string; serverKind?: string; displayName?: string; snapshot?: { state: string }; models?: { options: Array<{ id: string }> } }>;
      bot?: { id: string };
      bots?: Array<{ id: string; busy?: boolean; messages: Array<{ text?: string }> }>;
    };
    expect(response.status, JSON.stringify(result)).toBe(expected);
    return result;
  };
  try {
    const found = await api("GET", "/api/instances/ollama");
    expect(found.status).toMatchObject({ state: "ready", models: [{ name: "llama3.2:latest" }] });
    const listed = await api("GET", "/api/instances");
    const engine = listed.instances?.find((instance) => instance.serverKind === "ollama");
    expect(engine).toMatchObject({ displayName: "Ollama", snapshot: { state: "available" } });
    expect(engine?.models?.options.map((option) => option.id)).toContain("llama3.2:latest");
    const bot = (await api("POST", "/api/bots", {
      name: "Ollama fixture",
      modelSelection: { instanceId: engine!.instanceId, model: "llama3.2:latest" },
    }, 201)).bot;
    await api("POST", `/api/bots/${bot!.id}/messages`, { text: "Reply with pong" }, 202);
    await expect.poll(async () => {
      const current = (await api("GET", "/api/bots")).bots?.find((item) => item.id === bot!.id);
      return Boolean(current && !current.busy && current.messages.some((message) => message.text === "pong"));
    }, { timeout: 20_000 }).toBe(true);
    expect(ollama.chats.length).toBeGreaterThan(0);
    const second = (await api("POST", "/api/bots", {
      name: "Ollama fixture B",
      modelSelection: { instanceId: engine!.instanceId, model: "llama3.2:latest" },
    }, 201)).bot;
    await api("POST", `/api/bots/${second!.id}/messages`, { text: "Reply with pong" }, 202);
    await expect.poll(async () => {
      const current = (await api("GET", "/api/bots")).bots?.find((item) => item.id === second!.id);
      return Boolean(current && !current.busy && current.messages.some((message) => message.text === "pong"));
    }, { timeout: 20_000 }).toBe(true);
    const bots = (await api("GET", "/api/bots")).bots ?? [];
    expect(bots.filter((item) => item.id === bot!.id || item.id === second!.id).every((item) => item.messages.some((message) => message.text === "pong"))).toBe(true);
  } finally {
    await fixture.close();
  }
}, 60_000);

it("reports Ollama as not running and does not add an engine", async () => {
  const fixture = await launchVerificationServer({ OLLAMA_HOST: "127.0.0.1:1" });
  try {
    const found = await fetch(`${fixture.info.url}/api/instances/ollama?url=${encodeURIComponent("http://127.0.0.1:1")}`).then((response) => response.json()) as { status: { state: string } };
    expect(["not-running", "unreachable"]).toContain(found.status.state);
    const listed = await fetch(`${fixture.info.url}/api/instances`).then((response) => response.json()) as { instances: Array<{ serverKind?: string }> };
    expect(listed.instances.some((instance) => instance.serverKind === "ollama")).toBe(false);
  } finally {
    await fixture.close();
  }
}, 60_000);
