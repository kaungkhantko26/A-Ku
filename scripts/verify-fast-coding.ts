import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const home = mkdtempSync(join(tmpdir(), "aku-fast-fixture-"));
for (const name of Object.keys(process.env)) {
  if (!["PATH", "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "LANG", "LC_ALL", "TZ", "TMPDIR"].includes(name)) delete process.env[name];
}
process.env.HOME = home;
process.env.USERPROFILE = home;
process.env.OMB_DATA_DIR = join(home, "data");
const { OpenAICompatDriver } = await import("../server/drivers/openai-compat.ts");
const { recordEvents } = await import("../server/testing/events.ts");
const provider = await OpenAICompatDriver.create({ instanceId: "fast-coding-fixture", displayName: "Ollama", enabled: true,
  config: OpenAICompatDriver.decodeConfig({ url: "http://127.0.0.1:11434/v1", catalog: "ollama", model: "qwen2.5-coder:7b-aku-fast-8k" }), environment: {} });
const recorder = recordEvents(provider.adapter);
const started = performance.now();
try {
  await provider.adapter.sendTurn({ threadId: "disposable-fast-coding", model: "qwen2.5-coder:7b-aku-fast-8k",
    text: "Write only a Python function to add two numbers.", system: "AGENT_PROMPT_SHOULD_BE_REPLACED" });
  const completed = await recorder.until(event => event.type === "turn.completed", 120_000);
  assert(completed.type === "turn.completed" && completed.ok, "Local coding turn failed");
  const output = recorder.events.filter(event => event.type === "content.delta" && event.streamKind === "assistant_text")
    .map(event => event.type === "content.delta" ? event.delta : "").join("");
  assert(output.includes("def ") && output.includes("return"), "Expected Python function in real model reply");
  console.log(JSON.stringify({ ok: true, fixture: true, elapsedSeconds: +((performance.now() - started) / 1000).toFixed(2), codeReplyReceived: true }));
} finally {
  recorder.stop();
  await provider.dispose();
  rmSync(home, { recursive: true, force: true });
}
