import { persistableInstanceConfigs, type AppConfig } from "./config.ts";
import type { InstanceConfigMap } from "./contracts.ts";
import { findOllama, ollamaLocalUrls, ollamaOrigin, OLLAMA_PLACEHOLDER_KEY } from "./drivers/ollama.ts";
import { addEndpoint, localServerAlreadyAdded } from "./openai-compat-endpoints.ts";

export function ollamaEndpointUrl(origin: string): string {
  return `${ollamaOrigin(origin)}/v1`;
}

export function ollamaAlreadyPresent(instances: InstanceConfigMap, origin: string): boolean {
  const target = ollamaOrigin(origin);
  return Object.values(instances).some((entry) => {
    if (entry.driver !== "openai-compat") return false;
    const url = (entry.config as { url?: unknown } | undefined)?.url;
    return typeof url === "string" && ollamaOrigin(url) === target;
  });
}

const ADOPT_MISS_MS = 15_000;
let adopting: Promise<string | null> | null = null;
let missedAt = 0;

export function forgetOllamaAdoptMiss(): void {
  missedAt = 0;
}

function localOllamaConfigured(instances: InstanceConfigMap): boolean {
  return ollamaLocalUrls().some((origin) =>
    ollamaAlreadyPresent(instances, origin) || localServerAlreadyAdded(instances, ollamaEndpointUrl(origin)));
}

/** Adds a running local Ollama as an engine when none is configured yet. */
export async function adoptLocalOllama(options: {
  cfg: AppConfig;
  persist: (instanceId: string, instances: InstanceConfigMap) => Promise<void>;
  find?: typeof findOllama;
}): Promise<string | null> {
  if (adopting) return adopting;
  adopting = adoptOnce(options).finally(() => { adopting = null; });
  return adopting;
}

async function adoptOnce(options: {
  cfg: AppConfig;
  persist: (instanceId: string, instances: InstanceConfigMap) => Promise<void>;
  find?: typeof findOllama;
}): Promise<string | null> {
  if (options.cfg.ollamaSkipAutoAdd) return null;
  const instances = persistableInstanceConfigs(options.cfg);
  if (localOllamaConfigured(instances)) return null;
  if (Date.now() - missedAt < ADOPT_MISS_MS) return null;
  const status = await (options.find ?? findOllama)();
  if (status.state !== "ready" && status.state !== "no-models") {
    missedAt = Date.now();
    return null;
  }
  missedAt = 0;
  if (ollamaAlreadyPresent(instances, status.url)) return null;
  const url = ollamaEndpointUrl(status.url);
  if (localServerAlreadyAdded(instances, url)) return null;
  const added = addEndpoint(instances, { displayName: "Ollama", url, key: OLLAMA_PLACEHOLDER_KEY, catalog: "ollama" });
  if ("error" in added) return null;
  options.cfg.instances = instances;
  await options.persist(added.instanceId, instances);
  return added.instanceId;
}
