import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import type { AppConfig } from "./config.ts";
import type { InstanceConfigMap } from "./contracts.ts";
import { forgetOllamaAnswers } from "./drivers/ollama.ts";
import { adoptLocalOllama, forgetOllamaAdoptMiss, ollamaAlreadyPresent } from "./ollama-adopt.ts";

const running: Server[] = [];
afterEach(async () => {
  forgetOllamaAdoptMiss();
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
    const previous = process.env.OLLAMA_HOST;
    process.env.OLLAMA_HOST = origin;
    try {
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
      let finds = 0;
      expect(await adoptLocalOllama({
        cfg, persist: async () => {},
        find: async () => { finds += 1; return { state: "ready", url: origin, models: [{ name: "llama3.2:latest" }] }; },
      })).toBeNull();
      expect(finds).toBe(0);
    } finally {
      if (previous === undefined) delete process.env.OLLAMA_HOST;
      else process.env.OLLAMA_HOST = previous;
    }
  });

  it("does not probe again for a few seconds after Ollama was missing", async () => {
    const cfg = { instances: {} } as AppConfig;
    let finds = 0;
    const find = async () => { finds += 1; return { state: "not-running" as const, url: "http://127.0.0.1:11434", models: [] }; };
    expect(await adoptLocalOllama({ cfg, persist: async () => {}, find })).toBeNull();
    expect(await adoptLocalOllama({ cfg, persist: async () => {}, find })).toBeNull();
    expect(finds).toBe(1);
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
