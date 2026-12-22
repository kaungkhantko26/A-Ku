import type { InstanceInfo, ModelSelection } from "@/state/store";
import { localEngineForInject } from "../../shared/local-llm";

/** The engine the picker should open on: a CLI local-inject pick moves to the shared Local LLM engine when that engine is listed. */
export function pickerOpenInstance(
  instances: readonly InstanceInfo[],
  pickerInstances: readonly InstanceInfo[],
  selection: ModelSelection,
): InstanceInfo | undefined {
  const remapped = localEngineForInject(instances, selection);
  const instanceId = remapped?.instanceId ?? selection.instanceId;
  return pickerInstances.find((instance) => instance.instanceId === instanceId) ?? pickerInstances[0];
}

/** A local-inject pick on Claude or Codex becomes the shared Local LLM engine's own model when that engine can run it. */
export function pickerPickTarget(
  instances: readonly InstanceInfo[],
  instance: InstanceInfo,
  model: string,
): { instance: InstanceInfo; model: string } {
  const remapped = localEngineForInject(instances, { instanceId: instance.instanceId, model });
  const engine = remapped ? instances.find((candidate) => candidate.instanceId === remapped.instanceId) : undefined;
  return engine && remapped ? { instance: engine, model: remapped.model } : { instance, model };
}
