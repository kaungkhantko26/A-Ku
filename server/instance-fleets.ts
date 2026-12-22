// The engine instances a fresh install starts with, and the ones an existing product fleet gains.
// instanceConfigs (config.ts) copies every entry before it changes one.
import type { InstanceConfig, InstanceConfigMap } from "./contracts.ts";

export const OPENAI_API_INSTANCE = "openai";
export const OPENROUTER_API_INSTANCE = "openrouter";
export const XAI_API_INSTANCE = "xaiApi";
export const CLAUDE_API_INSTANCE = "claudeApi";
export const API_KEY_FLEET: InstanceConfigMap = {
  [OPENAI_API_INSTANCE]: {
    driver: "openai-compat", displayName: "OpenAI", access: "api", icon: { kind: "preset", preset: "openai" },
    config: { url: "https://api.openai.com/v1", apiKeyEnv: "OMB_OPENAI_API_KEY", catalog: "openai" },
  },
  [CLAUDE_API_INSTANCE]: {
    driver: "claudeAgent", displayName: "Claude (API key)", access: "api", icon: { kind: "preset", preset: "anthropic" },
    config: { requireApiKey: true },
  },
  [XAI_API_INSTANCE]: { driver: "grok", displayName: "xAI", access: "api", icon: { kind: "preset", preset: "xai" } },
  [OPENROUTER_API_INSTANCE]: {
    driver: "openai-compat", displayName: "OpenRouter", access: "api", icon: { kind: "preset", preset: "openrouter" },
    config: { url: "https://openrouter.ai/api/v1", apiKeyEnv: "OMB_OPENROUTER_API_KEY" },
  },
};

// Google retired Gemini CLI for the free/Pro/Ultra tiers on 2026-06-18; enterprise licences restore it with
// `{"instances": {"gemini": {"driver": "geminiAgent"}}}`.
export const DEFAULT_FLEET: InstanceConfigMap = {
  grokBuild: { driver: "grokBuild" },
  grok: { driver: "grokAgent" },
  kimi: { driver: "kimiAgent" },
  droid: { driver: "droidAgent" },
  githubCopilot: { driver: "copilotAgent" },
  commandCode: { driver: "commandCodeAgent" },
  kiro: { driver: "kiroAgent" },
  devin: { driver: "devinAgent" },
  claude: { driver: "claudeAgent" },
  codex: { driver: "codex" },
  chatgpt: { driver: "chatgptChat", displayName: "ChatGPT Chat", config: {} },
  antigravity: { driver: "antigravityAgent" },
  opencodeGo: { driver: "opencodeGo" },
  openaiCompat: { driver: "openai-compat" },
  mistral: { driver: "mistral" },
  minimax: { driver: "minimax" },
  minimaxCode: { driver: "minimaxCodeAgent" },
  qoderCli: { driver: "qoderAgent" },
  mistralVibe: { driver: "mistralVibeAgent" },
  cerebras: { driver: "cerebras" },
  groq: { driver: "groq" },
  greenference: { driver: "greenference" },
  modelgo: { driver: "modelgo" },
  meta: { driver: "meta" },
  deepseek: { driver: "deepseekAgent" },
  museCode: { driver: "museCode" },
  ...API_KEY_FLEET,
  qwen: { driver: "qwenAgent" },
  hermes: { driver: "hermesAgent" },
  cline: { driver: "clineAgent" },
  pi: { driver: "piAgent" },
  omp: { driver: "ompAgent" },
};

const CUSTOM_ONLY = {
  qwen: { driver: "qwenAgent" },
  hermes: { driver: "hermesAgent" },
  cline: { driver: "clineAgent" },
  pi: { driver: "piAgent" },
  omp: { driver: "ompAgent" },
  mistralVibe: { driver: "mistralVibeAgent" },
} as const;

/** Added to a saved fleet that holds a product engine (claude, grok or codex), when it lacks them. */
export const PRODUCT_FLEET_ADDITIONS = {
  grokBuild: { driver: "grokBuild" },
  grok: { driver: "grokAgent" },
  chatgpt: { driver: "chatgptChat", displayName: "ChatGPT Chat", config: {} },
  githubCopilot: { driver: "copilotAgent" },
  commandCode: { driver: "commandCodeAgent" },
  kiro: { driver: "kiroAgent" },
  devin: { driver: "devinAgent" },
  openaiCompat: { driver: "openai-compat" },
  mistral: { driver: "mistral" },
  minimax: { driver: "minimax" },
  minimaxCode: { driver: "minimaxCodeAgent" },
  qoderCli: { driver: "qoderAgent" },
  cerebras: { driver: "cerebras" },
  groq: { driver: "groq" },
  greenference: { driver: "greenference" },
  modelgo: { driver: "modelgo" },
  meta: { driver: "meta" },
  deepseek: { driver: "deepseekAgent" },
  museCode: { driver: "museCode" },
  ...API_KEY_FLEET,
  ...CUSTOM_ONLY,
} as const;

const fieldsOf = (config: unknown): Record<string, unknown> =>
  typeof config === "object" && config !== null && !Array.isArray(config) ? config as Record<string, unknown> : {};

/** A saved `chatgpt` entry that a settings save wrote without the plan sign-in mode, so it has been running on the first
 * Codex account's own login. One with its own Codex home, Company billing or a direct API is the person's own setup. */
export function chatgptPlanLostSignIn(saved: InstanceConfig | undefined): boolean {
  const fields = fieldsOf(saved?.config);
  return saved?.driver === "codex" && fields.authMode === undefined && !fields.managed && !fields.endpoint && !saved.environment?.CODEX_HOME;
}

/** Migrate the built-in ChatGPT account to tool-free chat without changing native Codex accounts. */
export function withChatGptPlanDefaults(saved: InstanceConfig | undefined, _codex: InstanceConfig | undefined): InstanceConfig | undefined {
  const previous = fieldsOf(saved?.config);
  if (saved?.driver === "codex" && (previous.authMode === "chatgpt-plan" || chatgptPlanLostSignIn(saved))) {
    return { ...saved, driver: "chatgptChat", displayName: "ChatGPT Chat", config: {} };
  }
  if (saved?.driver !== "chatgptChat") return saved;
  return { ...DEFAULT_FLEET.chatgpt, ...saved, config: {} };
}
