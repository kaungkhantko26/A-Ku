import type { InstanceInfo } from "@/state/store";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";

export function OpenAiModeSwitch({ instances, selected, busy, onPick, onSetUp }: {
  instances: readonly InstanceInfo[]; selected: string; busy: boolean;
  onPick: (instance: InstanceInfo, model: string) => void;
  onSetUp: (instance: InstanceInfo, keyboard: boolean) => void;
}) {
  const agent = instances.find(instance => instance.driverKind === "codex" && !(instance.snapshot.state === "available" && instance.snapshot.chatgptPlan));
  const chat = instances.find(instance => instance.driverKind === "chatgptChat");
  if (!agent && !chat) return null;
  return <div className="grid shrink-0 grid-cols-2 gap-2 border-b border-hairline p-2" role="group" aria-label={t("chatMode.group")}>
    {[[agent, "agent"], [chat, "chat"]].map(([value, kind]) => {
      const instance = value as InstanceInfo | undefined;
      const mode = kind as "agent" | "chat";
      return <button key={mode} type="button" disabled={!instance || busy || Boolean(instance.policy)} aria-pressed={instance?.instanceId === selected}
        onClick={() => {
          if (!instance) return;
          const model = instance.models.default || instance.models.options[0]?.id;
          if (!model || instance.snapshot.state !== "available" || instance.snapshot.authenticated === false) onSetUp(instance, false);
          else onPick(instance, model);
        }} className={cn("rounded-xl border border-hairline px-3 py-2 text-left text-[12px] disabled:opacity-40", instance?.instanceId === selected ? "bg-control text-ink ring-1 ring-ink/20" : "text-ink-secondary hover:bg-control")}>
        <span className="block font-medium">{t(mode === "agent" ? "chatMode.agent" : "chatMode.chat")}</span>
        <span className="mt-0.5 block text-[10px] opacity-70">{t(mode === "agent" ? "chatMode.agentHint" : "chatMode.chatHint")}</span>
      </button>;
    })}
  </div>;
}
