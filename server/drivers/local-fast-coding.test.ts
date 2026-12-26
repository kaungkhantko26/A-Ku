import { afterEach, describe, expect, it, vi } from "vitest";
import { recordEvents } from "../testing/events.ts";
import { OpenAICompatDriver } from "./openai-compat.ts";
import { forgetServedModels } from "./ollama-context.ts";
import { forgetOllamaAnswers } from "./ollama.ts";
import { FAST_CODING_SYSTEM, isFastCodingModel } from "./local-fast-coding.ts";

const fast = "qwen2.5-coder:7b-aku-fast-8k";
const regular = "qwen2.5-coder:7b-omb-32k";
afterEach(() => { vi.unstubAllGlobals(); forgetServedModels(); forgetOllamaAnswers(); });

describe("local fast coding", () => {
  it("requires the explicit preset name", () => {
    expect(isFastCodingModel(fast)).toBe(true);
    expect(isFastCodingModel(regular)).toBe(false);
    expect(isFastCodingModel("qwen2.5-coder:7b")).toBe(false);
  });

  it.each([fast, regular])("sends the intended coding mode for %s", async model => {
    const requests: Array<Record<string, any>> = [];
    vi.stubGlobal("fetch", vi.fn(async (url: unknown, init?: RequestInit) => {
      const path = new URL(String(url)).pathname;
      if (path === "/api/version") return Response.json({ version: "0.40.26" });
      if (path === "/api/tags") return Response.json({ models: [fast, regular].map(name => ({ name, size: 4_700_000_000, details: { family: "qwen2", parameter_size: "7.6B", quantization_level: "Q4_K_M" } })) });
      if (path === "/api/show") {
        const selected = JSON.parse(String(init?.body)).model;
        return Response.json({ capabilities: ["completion", "tools"], parameters: `num_ctx ${selected === fast ? 8192 : 32768}`, model_info: { "qwen2.context_length": 32768 } });
      }
      if (path === "/api/ps") return Response.json({ models: [] });
      if (path === "/v1/models") return Response.json({ data: [] });
      if (path !== "/v1/chat/completions") throw new Error(`Unexpected fixture request ${path}`);
      requests.push(JSON.parse(String(init?.body)));
      return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "Here is the code." }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`, { headers: { "content-type": "text/event-stream" } });
    }));
    const provider = await OpenAICompatDriver.create({ instanceId: "local-preset-fixture", displayName: "Ollama", enabled: true,
      config: OpenAICompatDriver.decodeConfig({ url: "http://127.0.0.1:11434/v1", catalog: "ollama", model }), environment: {} });
    const recorder = recordEvents(provider.adapter);
    try {
      await provider.adapter.sendTurn({ threadId: "preset-test", model, text: "Write a Python function.", system: "ORIGINAL_AGENT_INSTRUCTIONS", systemStable: "ORIGINAL_AGENT_INSTRUCTIONS", systemVolatile: "LONG_AGENT_CONTEXT" });
      expect(await recorder.until(event => event.type === "turn.completed")).toMatchObject({ ok: true });
      expect(requests).toHaveLength(1);
      expect(requests[0]!.messages.at(-1).content).toContain("Write a Python function.");
      const system = requests[0]!.messages.filter((message: any) => message.role === "system").map((message: any) => message.content).join("\n");
      if (model === fast) {
        expect(system).toContain(FAST_CODING_SYSTEM);
        expect(system).not.toContain("ORIGINAL_AGENT_INSTRUCTIONS");
        expect(system).not.toContain("LONG_AGENT_CONTEXT");
        expect(requests[0]!.tools).toBeUndefined();
      } else {
        expect(system).toContain("ORIGINAL_AGENT_INSTRUCTIONS");
        expect(system).not.toContain(FAST_CODING_SYSTEM);
      }
    } finally { recorder.stop(); await provider.dispose(); }
  });
});
