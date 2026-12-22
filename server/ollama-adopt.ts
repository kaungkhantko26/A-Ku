import { persistableInstanceConfigs, type AppConfig } from "./config.ts";
import type { InstanceConfigMap } from "./contracts.ts";
import { findOllama, ollamaOrigin, OLLAMA_PLACEHOLDER_KEY } from "./drivers/ollama.ts";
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

let adopting: Promise<string | null> | null = null;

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
  const status = await (options.find ?? findOllama)();
  if (status.state !== "ready" && status.state !== "no-models") return null;
  if (ollamaAlreadyPresent(instances, status.url)) return null;
  const url = ollamaEndpointUrl(status.url);
  if (localServerAlreadyAdded(instances, url)) return null;
  const added = addEndpoint(instances, { displayName: "Ollama", url, key: OLLAMA_PLACEHOLDER_KEY, catalog: "ollama" });
  if ("error" in added) return null;
  options.cfg.instances = instances;
  await options.persist(added.instanceId, instances);
  return added.instanceId;
}
