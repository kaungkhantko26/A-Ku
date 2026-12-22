/** Local inject ids (`ollama::qwen3:8b`) and the first-class Local LLM engines that can run the same model. */

export const OPENROUTER_INSTANCE_ID = "openrouter";
export const LOCAL_LLM_SETUP_ID = "local-llm-setup";

const INJECT = /^(ollama|local_ollama|lmstudio|omlx|exo|unsloth|unsloth_api|rapid_mlx)::(.+)$/;

const HOST_PORTS: Record<string, string> = {
  ollama: "11434",
  local_ollama: "11434",
  lmstudio: "1234",
  omlx: "8080",
  exo: "52415",
  unsloth: "8888",
  unsloth_api: "8888",
  rapid_mlx: "8000",
};

export interface LocalLlmInstance {
  instanceId: string;
  driverKind?: string;
  displayName?: string;
  serverKind?: string;
  access?: string;
  url?: string;
  placeholderKey?: boolean;
  models?: { options: ReadonlyArray<{ id: string }> };
}

export function decodeLocalInject(model: string | undefined): { host: string; model: string } | null {
  if (!model) return null;
  const match = INJECT.exec(model);
  return match ? { host: match[1]!, model: match[2]! } : null;
}

export function isLocalNetworkUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  try {
    const host = new URL(raw).hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".local")) return true;
    return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || /^f[cd][0-9a-f]{2}:/i.test(host);
  } catch {
    return false;
  }
}

export function isOpenRouterInstance(instance: { instanceId: string; url?: string } | undefined): boolean {
  if (!instance) return false;
  if (instance.instanceId === OPENROUTER_INSTANCE_ID) return true;
  if (!instance.url) return false;
  try {
    const host = new URL(instance.url).hostname.replace(/\.$/, "").toLowerCase();
    return host === "openrouter.ai" || host.endsWith(".openrouter.ai");
  } catch {
    return false;
  }
}

/** Ollama, LM Studio, and other OpenAI-compatible servers on this computer or a local network. */
export function isLocalLlmInstance(instance: LocalLlmInstance | undefined): boolean {
  if (!instance || instance.driverKind !== "openai-compat") return false;
  if (instance.serverKind === "ollama" || instance.placeholderKey === true) return true;
  if (isLocalNetworkUrl(instance.url)) return true;
  const name = instance.displayName?.trim().toLowerCase() ?? "";
  return name === "ollama" || name === "lm studio" || name === "local llm";
}

function hostMatches(instance: LocalLlmInstance, host: string): boolean {
  if (!isLocalLlmInstance(instance)) return false;
  if ((host === "ollama" || host === "local_ollama") && (instance.serverKind === "ollama" || instance.placeholderKey || instance.displayName?.toLowerCase() === "ollama")) {
    return true;
  }
  const port = HOST_PORTS[host];
  if (port && instance.url) {
    try { return new URL(instance.url).port === port || (port === "80" && !new URL(instance.url).port); } catch { return false; }
  }
  return host === "lmstudio" && instance.displayName?.toLowerCase() === "lm studio";
}

/** The first-class Local LLM engine and native model id for a CLI local-inject pick, when that engine lists the model. */
export function localEngineForInject(
  instances: readonly LocalLlmInstance[],
  selection: { instanceId?: string; model?: string },
): { instanceId: string; model: string } | null {
  const inject = decodeLocalInject(selection.model);
  if (!inject) return null;
  const current = instances.find((instance) => instance.instanceId === selection.instanceId);
  if (current && isLocalLlmInstance(current)) return null;
  const engine = instances.find((instance) => hostMatches(instance, inject.host) && (
    !instance.models || instance.models.options.some((option) => option.id === inject.model || option.id === `${inject.model}:latest`)
  )) ?? instances.find((instance) => hostMatches(instance, inject.host));
  if (!engine) return null;
  const listed = engine.models?.options.find((option) => option.id === inject.model || option.id === `${inject.model}:latest`);
  return { instanceId: engine.instanceId, model: listed?.id ?? inject.model };
}
