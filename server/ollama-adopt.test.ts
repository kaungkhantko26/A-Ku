import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import type { AppConfig } from "./config.ts";
import type { InstanceConfigMap } from "./contracts.ts";
import { forgetOllamaAnswers } from "./drivers/ollama.ts";
import { adoptLocalOllama, ollamaAlreadyPresent } from "./ollama-adopt.ts";

const running: Server[] = [];
afterEach(async () => {
  forgetOllamaAnswers();
  for (const server of running.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

async function fakeOllama(models: Array<{ name: string }> = [{ name: "llama3.2:latest" }]) {
  const server = createServer((request, response) => {
    response.setHeader("content-type", "application/json");
    if (request.url === "/api/tags") return response.end(JSON.stringify({ models }));
    if (request.url === "/api/version") return response.end(JSON.stringify({ version: "0.12.6" }));
    response.statusCode = 404;
    response.end("{}");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  running.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe("adopting a local Ollama", () => {
  it("adds a ready local Ollama once, with its pulled models' engine", async () => {
    const origin = await fakeOllama();
    const cfg = { instances: {} } as AppConfig;
    const saved: InstanceConfigMap[] = [];
    const id = await adoptLocalOllama({
      cfg,
      persist: async (_instanceId, instances) => { saved.push(instances); },
      find: async () => ({ state: "ready", url: origin, models: [{ name: "llama3.2:latest" }] }),
    });
    expect(id).toMatch(/^openai-compat-/);
    expect(saved).toHaveLength(1);
    expect(ollamaAlreadyPresent(cfg.instances!, origin)).toBe(true);
    expect(await adoptLocalOllama({
      cfg, persist: async () => {},
      find: async () => ({ state: "ready", url: origin, models: [{ name: "llama3.2:latest" }] }),
    })).toBeNull();
  });

  it("leaves Ollama off when it is not running, and after someone removed it", async () => {
    const cfg = { instances: {} } as AppConfig;
    expect(await adoptLocalOllama({
      cfg, persist: async () => {},
      find: async () => ({ state: "not-running", url: "http://127.0.0.1:11434", models: [] }),
    })).toBeNull();
    expect(cfg.instances).toEqual({});
    cfg.ollamaSkipAutoAdd = true;
    expect(await adoptLocalOllama({
      cfg, persist: async () => {},
      find: async () => ({ state: "ready", url: "http://127.0.0.1:11434", models: [{ name: "llama3.2:latest" }] }),
    })).toBeNull();
  });

  it("still adds Ollama when it is running with no models yet", async () => {
    const origin = await fakeOllama([]);
    const cfg = { instances: {} } as AppConfig;
    const id = await adoptLocalOllama({
      cfg, persist: async () => {},
      find: async () => ({ state: "no-models", url: origin, models: [] }),
    });
    expect(id).toMatch(/^openai-compat-/);
    expect(cfg.instances![id!].access).toBe("custom");
    expect((cfg.instances![id!].config as { catalog?: string; url?: string })).toMatchObject({ catalog: "ollama", url: `${origin}/v1` });
  });
});
