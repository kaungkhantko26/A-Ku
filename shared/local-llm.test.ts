import { describe, expect, it } from "vitest";

import { decodeLocalInject, isLocalLlmInstance, isLocalNetworkUrl, isOpenRouterInstance, localEngineForInject } from "./local-llm.ts";

const ollama = {
  instanceId: "openai-compat-ollama", driverKind: "openai-compat", displayName: "Ollama",
  serverKind: "ollama" as const, access: "custom", url: "http://127.0.0.1:11434/v1", placeholderKey: true,
  models: { options: [{ id: "qwen3:8b" }, { id: "llama3.2:latest" }] },
};

describe("local LLM helpers", () => {
  it("reads a CLI local-inject id", () => {
    expect(decodeLocalInject("ollama::qwen3:8b")).toEqual({ host: "ollama", model: "qwen3:8b" });
    expect(decodeLocalInject("qwen3:8b")).toBeNull();
  });

  it("recognises loopback and private Local LLM addresses", () => {
    expect(isLocalNetworkUrl("http://127.0.0.1:11434/v1")).toBe(true);
    expect(isLocalNetworkUrl("http://localhost:1234/v1")).toBe(true);
    expect(isLocalNetworkUrl("https://openrouter.ai/api/v1")).toBe(false);
  });

  it("treats Ollama and a loopback OpenAI-compatible server as Local LLM", () => {
    expect(isLocalLlmInstance(ollama)).toBe(true);
    expect(isLocalLlmInstance({ instanceId: "openai-compat-lm", driverKind: "openai-compat", url: "http://127.0.0.1:1234/v1" })).toBe(true);
    expect(isLocalLlmInstance({ instanceId: "openrouter", driverKind: "openai-compat", url: "https://openrouter.ai/api/v1" })).toBe(false);
  });

  it("recognises the built-in OpenRouter connection", () => {
    expect(isOpenRouterInstance({ instanceId: "openrouter" })).toBe(true);
    expect(isOpenRouterInstance({ instanceId: "openaiCompat", url: "https://openrouter.ai/api/v1" })).toBe(true);
    expect(isOpenRouterInstance({ instanceId: "openai", url: "https://api.openai.com/v1" })).toBe(false);
  });

  it("maps a Codex Ollama inject pick onto the shared Ollama engine", () => {
    expect(localEngineForInject(
      [{ instanceId: "codex", driverKind: "codex" }, ollama],
      { instanceId: "codex", model: "ollama::qwen3:8b" },
    )).toEqual({ instanceId: "openai-compat-ollama", model: "qwen3:8b" });
  });

  it("leaves a bot already on the Local LLM engine unchanged", () => {
    expect(localEngineForInject([ollama], { instanceId: ollama.instanceId, model: "ollama::qwen3:8b" })).toBeNull();
  });
});
