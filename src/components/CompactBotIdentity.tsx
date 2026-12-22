import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Bot } from "@/state/store";
import { t } from "@/lib/i18n";
import { MAUS_COLORS, type MausColor } from "@/lib/mascot";
import { MASCOT_BODY_IDS } from "../../shared/mascot-bodies";
import { bodyName, colorName } from "@/lib/mascot-names";
import type { BotPatch } from "./bot-settings/useBotSettingsDerived";
import { BotAvatar } from "./Avatar";
import { FlatBotAvatar } from "./FlatBotAvatar";
import { cn } from "@/lib/cn";

export function CompactBotIdentity({ bot, patch }: { bot: Bot; patch: (value: BotPatch) => void }) {
  const color = bot.mascotBodyColor || MAUS_COLORS[bot.color];
  const choose = (value: BotPatch) => patch({ avatarCrop: "mascot", mascotMaterial: "matte", mascotFaceColor: "black", ...value });
  return <div className="space-y-4" data-compact-bot-identity>
    <div className="flex justify-center py-3"><BotAvatar bot={bot} size={104} /></div>
    <label className="block text-[12px] text-ink-secondary">{t("botSettings.identity.name")}
      <input autoFocus maxLength={80} value={bot.name} onChange={event => patch({ name: event.target.value })} placeholder={t("botIdentity.namePlaceholder")} className="mt-1 w-full rounded-xl border border-hairline bg-control px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-ink-secondary" />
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
  </div>;
}

export function CompactBotEditor({ bot, onSave, onClose, onMore }: { bot: Bot; onSave: (value: BotPatch) => void; onClose: () => void; onMore: () => void }) {
  const [changes, setChanges] = useState<BotPatch>({});
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => previous?.focus();
  }, []);
  const value = { ...bot, ...changes } as Bot;
  return <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/65 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={ref} role="dialog" aria-modal="true" aria-label={t("botIdentity.editTitle")} className="max-h-[92dvh] w-full max-w-[440px] overflow-y-auto rounded-[22px] border border-hairline/50 bg-panel p-4 shadow-2xl" onKeyDown={event => {
      if (event.key === "Escape") { event.stopPropagation(); onClose(); }
      if (event.key === "Tab") { const fields = ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input');if(!fields?.length)return;const first=fields[0],last=fields[fields.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();} }
    }}>
      <div className="relative flex justify-center py-1"><h2 className="text-[16px] font-medium">{t("botIdentity.editTitle")}</h2><button type="button" onClick={onClose} aria-label={t("common.close")} className="absolute right-0 p-1 text-ink-secondary"><X size={18} /></button></div>
      <CompactBotIdentity bot={value} patch={patch => setChanges(current => ({ ...current, ...patch }))} />
      <button type="button" onClick={onMore} className="mt-3 text-[12px] text-ink-secondary hover:text-ink">{t("botIdentity.moreSettings")}</button>
      <div className="mt-4 flex gap-2"><button type="button" onClick={onClose} className="ui-button flex-1 justify-center rounded-full">{t("common.cancel")}</button><button type="button" disabled={!value.name.trim()} onClick={() => onSave(changes)} className="ui-button ui-button-primary flex-1 justify-center rounded-full">{t("common.save")}</button></div>
    </div>
  </div>;
}
