import { FAST_CODING_SYSTEM } from "../server/drivers/local-fast-coding.ts";

const origin = "http://127.0.0.1:11434";
const base = process.argv[2] || "qwen2.5-coder:7b-omb-32k";
const model = "qwen2.5-coder:7b-aku-fast-8k";
async function call(path, body) {
  const response = await fetch(`${origin}/api/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(300_000),
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error || `Ollama HTTP ${response.status}`);
  return result;
}

const tags = await call("tags");
if (!tags.models.some(item => item.name === base)) throw new Error(`Base model is not installed: ${base}`);
if (tags.models.some(item => item.name === model)) {
  const existing = await call("show", { model });
  if (!/num_ctx\s+8192\b/.test(existing.parameters || "") || existing.system !== FAST_CODING_SYSTEM) {
    throw new Error(`An existing custom ${model} differs from this preset; it was preserved.`);
  }
} else {
  await call("create", { model, from: base, system: FAST_CODING_SYSTEM,
    parameters: { num_ctx: 8192, temperature: 0.1 }, stream: false });
}
const preset = await call("show", { model });
if (!/num_ctx\s+8192\b/.test(preset.parameters || "")) throw new Error("Preset context verification failed");
console.log(JSON.stringify({ createdOrVerified: model, originalPreserved: base }));

if (process.argv.includes("--benchmark")) {
  const results = [];
  for (const [selected, context] of [[base, 32768], [model, 8192]]) {
    await call("generate", { model: selected, prompt: "Reply with only OK", system: FAST_CODING_SYSTEM,
      stream: false, keep_alive: "15m", options: { num_ctx: context, num_predict: 4 } });
    const result = await call("generate", { model: selected,
      prompt: "Write a Python function that removes duplicate strings while preserving their order. Return only the function.",
      system: FAST_CODING_SYSTEM, stream: false, keep_alive: "15m",
      options: { num_ctx: context, num_predict: 128, temperature: 0.1, seed: 42 } });
    if (!result.done || !result.eval_count || !result.eval_duration || !result.response?.trim()) throw new Error(`Incomplete benchmark: ${selected}`);
    results.push({ model: selected, context, outputTokens: result.eval_count,
      tokensPerSecond: +(result.eval_count * 1e9 / result.eval_duration).toFixed(2),
      totalSeconds: +(result.total_duration / 1e9).toFixed(2),
      promptSeconds: +(result.prompt_eval_duration / 1e9).toFixed(2),
      loadSeconds: +(result.load_duration / 1e9).toFixed(2) });
  }
  console.log(JSON.stringify({ measuredAt: new Date().toISOString(), results }, null, 2));
}
