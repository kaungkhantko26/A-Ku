import { describe, expect, it } from "vitest";

import type { InstanceInfo } from "@/state/store";
import { pickerOpenInstance, pickerPickTarget } from "./model-picker-open";

const codex: InstanceInfo = {
  instanceId: "codex", driverKind: "codex", displayName: "Codex", access: "subscription",
  snapshot: { state: "unavailable", reason: "`codex` CLI not found" },
  models: { default: "gpt-5.6", options: [{ id: "gpt-5.6", label: "GPT-5.6" }, { id: "ollama::qwen3:8b", label: "qwen3:8b (Ollama)", custom: true }] },
};
const ollama: InstanceInfo = {
  instanceId: "openai-compat-ollama", driverKind: "openai-compat", displayName: "Ollama", access: "custom",
  serverKind: "ollama", url: "http://127.0.0.1:11434/v1", placeholderKey: true,
  snapshot: { state: "available", authenticated: true },
  models: { default: "qwen3:8b", options: [{ id: "qwen3:8b", label: "qwen3:8b", custom: true }] },
};

describe("picker open and pick for Local LLM", () => {
  it("opens the Ollama engine when the bot is on a Codex Ollama inject model", () => {
    expect(pickerOpenInstance([codex, ollama], [codex, ollama], { instanceId: "codex", model: "ollama::qwen3:8b" })?.instanceId)
      .toBe("openai-compat-ollama");
  });

  it("picks the shared Ollama engine instead of Codex for an inject model", () => {
    expect(pickerPickTarget([codex, ollama], codex, "ollama::qwen3:8b")).toEqual({ instance: ollama, model: "qwen3:8b" });
  });
});
