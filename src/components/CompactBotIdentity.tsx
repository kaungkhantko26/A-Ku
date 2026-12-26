import { useEffect, useRef, useState } from "react";
import { Shuffle, Trash2, X } from "lucide-react";
import { BotEditorStore, useStore, type Action, type Bot } from "@/state/store";
import { t } from "@/lib/i18n";
import { MAUS_COLORS, type MausColor } from "@/lib/mascot";
import { MASCOT_BODY_IDS } from "../../shared/mascot-bodies";
import { bodyName, colorName } from "@/lib/mascot-names";
import { randomBotName } from "@/lib/random-bot-name";
import { BOT_PROFILE_LIMITS } from "../../shared/bot-profile";
import type { BotPatch } from "./bot-settings/useBotSettingsDerived";
import { BotAvatar } from "./Avatar";
import { FlatBotAvatar } from "./FlatBotAvatar";
import { ModelPicker } from "./ModelPicker";
import { cn } from "@/lib/cn";

export function CompactBotIdentity({ bot, patch, existingNames = [] }: { bot: Bot; patch: (value: BotPatch) => void; existingNames?: string[] }) {
  const color = bot.mascotBodyColor || MAUS_COLORS[bot.color];
  const choose = (value: BotPatch) => patch({ avatarCrop: "mascot", mascotMaterial: "matte", mascotFaceColor: "black", ...value });
  return <div className="space-y-4" data-compact-bot-identity>
    <div className="flex justify-center py-3"><BotAvatar bot={bot} size={104} /></div>
    <label className="block text-[12px] text-ink-secondary">{t("botSettings.identity.name")}
      <span className="mt-1 flex gap-2">
        <input autoFocus maxLength={80} value={bot.name} onChange={event => patch({ name: event.target.value })} placeholder={t("botIdentity.namePlaceholder")} className="min-w-0 flex-1 rounded-xl border border-hairline bg-control px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-ink-secondary" />
        <button type="button" aria-label={t("newBot.randomName")} onClick={() => patch({ name: randomBotName(Math.random() < 0.5 ? "female" : "male", bot.name, existingNames) })}
          className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-hairline bg-control text-ink-secondary hover:text-ink"><Shuffle size={16} /></button>
      </span>
    </label>
    <div><p className="mb-1 text-[12px] text-ink-secondary">{t("botIdentity.avatar")}</p>
      <div className="rounded-xl border border-hairline bg-control p-3">
        <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={t("botIdentity.avatar")}>
          {MASCOT_BODY_IDS.map(body => <button key={body} type="button" aria-label={bodyName(body)} aria-pressed={(bot.mascotBody ?? "cursor") === body} onClick={() => choose({ mascotBody: body })} className={cn("flex justify-center rounded-lg py-1.5 hover:bg-ink/10", (bot.mascotBody ?? "cursor") === body && "ring-1 ring-inset ring-ink/40")}><FlatBotAvatar body={body} color={color} size={38} /></button>)}
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-hairline pt-3" role="group" aria-label={t("botIdentity.color")}>
          {(Object.keys(MAUS_COLORS) as MausColor[]).map(tone => <button key={tone} type="button" aria-label={colorName(tone)} aria-pressed={bot.color === tone} onClick={() => choose({ color: tone, mascotBodyColor: null })} className={cn("size-[22px] rounded-full ring-offset-2 ring-offset-control", bot.color === tone && "ring-1 ring-ink-secondary")} style={{ background: MAUS_COLORS[tone] }} />)}
        </div>
      </div>
    </div>
    <label className="block text-[12px] text-ink-secondary">{t("botSettings.identity.blurb")}
      <textarea maxLength={BOT_PROFILE_LIMITS.description} value={bot.description} onChange={event => patch({ description: event.target.value })} placeholder={t("botSettings.identity.blurbPlaceholder")}
        className="mt-1 min-h-[64px] w-full resize-y rounded-xl border border-hairline bg-control px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-ink-secondary" />
    </label>
    <label className="block text-[12px] text-ink-secondary">{t("botIdentity.soul.label")}
      <textarea maxLength={BOT_PROFILE_LIMITS.soul} value={bot.soul} onChange={event => patch({ soul: event.target.value })} placeholder={t("bot.soul.placeholder")}
        className="mt-1 min-h-[88px] w-full resize-y rounded-xl border border-hairline bg-control px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-ink-secondary" />
    </label>
    <div>
      <p className="mb-1 text-[12px] text-ink-secondary">{t("model.section.default")}</p>
      <ModelPicker bot={bot} contained setsBotModel />
    </div>
  </div>;
}

export function CompactBotEditor({ bot, onSave, onClose, onMore, onDelete, existingNames = [] }: { bot: Bot; onSave: (value: BotPatch) => void; onClose: () => void; onMore: () => void; onDelete?: () => void; existingNames?: string[] }) {
  const parent = useStore();
  const [changes, setChanges] = useState<BotPatch>({});
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => previous?.focus();
  }, []);
  const value = { ...bot, ...changes } as Bot;
  const scopedStore: ReturnType<typeof useStore> = {
    ...parent,
    state: {
      ...parent.state,
      bots: parent.state.bots.some(existing => existing.id === bot.id)
        ? parent.state.bots.map(existing => existing.id === bot.id ? value : existing)
        : [value, ...parent.state.bots],
    },
    dispatch: (action: Action) => {
      if (action.type === "setModel" && action.botId === bot.id) setChanges(current => ({ ...current, modelSelection: action.selection }));
      else if (action.type === "updateBot" && action.botId === bot.id) setChanges(current => ({ ...current, ...action.patch }));
      else parent.dispatch(action);
    },
  };
  return <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/65 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={ref} role="dialog" aria-modal="true" aria-label={t("botIdentity.editTitle")} className="flex h-[min(720px,92dvh)] w-full max-w-[440px] flex-col overflow-hidden rounded-[22px] border border-hairline/50 bg-panel p-4 shadow-2xl" onKeyDown={event => {
      if (event.key === "Escape") { event.stopPropagation(); onClose(); }
      if (event.key === "Tab") { const fields = ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input,textarea');if(!fields?.length)return;const first=fields[0],last=fields[fields.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();} }
    }}>
      <div className="relative flex shrink-0 justify-center py-1"><h2 className="text-[16px] font-medium">{t("botIdentity.editTitle")}</h2><button type="button" onClick={onClose} aria-label={t("common.close")} className="absolute right-0 p-1 text-ink-secondary"><X size={18} /></button></div>
      <div className="min-h-0 flex-1 overflow-y-auto"><BotEditorStore value={scopedStore}><CompactBotIdentity bot={value} existingNames={existingNames} patch={patch => setChanges(current => ({ ...current, ...patch }))} /></BotEditorStore></div>
      <button type="button" onClick={onMore} className="mt-3 shrink-0 text-[12px] text-ink-secondary hover:text-ink">{t("botIdentity.moreSettings")}</button>
      {onDelete && <button type="button" onClick={onDelete} className="mt-3 flex shrink-0 items-center justify-center gap-2 rounded-lg py-2 text-[13px] text-danger hover:bg-danger/10"><Trash2 size={16} aria-hidden="true" />{t("sidebar.bot.delete")}</button>}
      <div className="mt-4 flex shrink-0 gap-2"><button type="button" onClick={onClose} className="ui-button flex-1 justify-center rounded-full">{t("common.cancel")}</button><button type="button" disabled={!value.name.trim()} onClick={() => onSave(changes)} className="ui-button ui-button-primary flex-1 justify-center rounded-full">{t("common.save")}</button></div>
    </div>
  </div>;
}
