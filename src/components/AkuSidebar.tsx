import { MoreHorizontal, Plus, Search } from "lucide-react";
import { sameFields, useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { openBot, visibleMessages } from "@/state/store";
import { useShowThreads } from "@/lib/thread-preferences";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { BotAvatar } from "./Avatar";
import { SidebarFooter } from "./SidebarFooter";
import { botPreview } from "./sidebar-preview";
import { openCommandPalette } from "./CommandPalette";

export function AkuSidebar({ open }: { open: boolean; onClose: () => void }) {
  const state = useStoreSelector(s => ({ bots: s.bots, instances: s.instances, selectedId: s.selectedId, activeView: s.activeView }), sameFields);
  const dispatch = useStoreDispatch(), showThreads = useShowThreads();
  const bots = state.bots.filter(bot => !bot.hidden && !bot.sidebarHidden && !bot.movedTo);
  const primary = bots.find(bot => bot.defaultBot && !bot.defaultBot.person);
  const listed = bots.filter(bot => bot.id !== primary?.id);
  const select = (bot: typeof bots[number]) => { openBot(dispatch, bot, showThreads); };
  const button = "flex size-9 items-center justify-center rounded-full bg-ink/[0.06] text-ink-secondary hover:bg-ink/10 hover:text-ink";
  return <aside data-aku-sidebar className={cn("relative flex h-full w-[280px] shrink-0 flex-col border-r border-hairline/50 bg-panel max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-[280px]", !open && "max-md:hidden")}>
    <div className="flex h-[58px] shrink-0 items-center justify-end gap-2 px-4" data-aku-sidebar-controls>
      <button type="button" onClick={openCommandPalette} aria-label={t("sidebar.searchAria")} title={t("sidebar.search")} className={button}><Search size={17} /></button>
      <button type="button" onClick={() => dispatch({ type: "newBot" })} aria-label={t("sidebar.newBot")} title={t("sidebar.newBot")} className={button}><Plus size={20} /></button>
    </div>
    {primary && <button type="button" onClick={() => select(primary)} aria-label={primary.name} aria-current={state.activeView === "chat" && state.selectedId === primary.id ? "page" : undefined} className="mx-auto mb-4 flex w-32 shrink-0 flex-col items-center gap-2 rounded-2xl py-3 hover:bg-ink/[0.04]">
      <BotAvatar bot={primary} size={60} /><span className="max-w-full truncate text-[13px] text-ink">{primary.name}</span>
    </button>}
    <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3" aria-label={t("sidebar.section.bots")}>
      {listed.map(bot => <div key={bot.id} className="group relative mb-1">
        <button type="button" data-sidebar-bot-row={bot.id} onClick={() => select(bot)} aria-current={state.activeView === "chat" && state.selectedId === bot.id ? "page" : undefined} className={cn("flex h-[58px] w-full items-center gap-3 rounded-xl px-2.5 text-left hover:bg-ink/[0.04]", state.activeView === "chat" && state.selectedId === bot.id && "bg-ink/[0.07]")}>
          <BotAvatar bot={bot} size={36} /><span className="min-w-0 flex-1"><span className="block truncate text-[14px] text-ink">{bot.name}</span><span className="mt-0.5 block truncate text-[12px] text-ink-secondary">{botPreview(bot, visibleMessages(bot), state.instances, false)}</span></span>
        </button>
        <button type="button" aria-label={t("sidebar.bot.actions", { name: bot.name })} title={t("botIdentity.editTitle")} onClick={() => { dispatch({ type: "select", id: bot.id }); dispatch({ type: "toggleSettings", open: true }); }} className="absolute right-1 top-1 rounded-lg bg-panel p-1 text-ink-secondary opacity-0 hover:text-ink focus:opacity-100 group-hover:opacity-100"><MoreHorizontal size={15} /></button>
      </div>)}
    </nav>
    <SidebarFooter density="comfortable" simple toolsCollapsed />
  </aside>;
}
