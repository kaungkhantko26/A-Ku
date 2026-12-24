import { useEffect, useState } from "react";
import type { DesktopWidget } from "@/types/ogb";
import { t } from "@/lib/i18n";

export function DesktopWidgetsSection() {
  const bridge = window.ogb?.desktopWidgets;
  const [widgets, setWidgets] = useState<DesktopWidget[]>([]);
  const [busy, setBusy] = useState(Boolean(bridge));
  const [error, setError] = useState("");
  const run = async (action: () => Promise<DesktopWidget[]>) => {
    setBusy(true); setError("");
    try { setWidgets(await action()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (!bridge) return;
    let live = true;
    const refresh = () => { void bridge.list().then(value => { if (live) setWidgets(value); }).catch(cause => { if (live) setError(String(cause)); }).finally(() => { if (live) setBusy(false); }); };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { live = false; window.removeEventListener("focus", refresh); };
  }, [bridge]);
  if (!bridge) return null;
  return <section aria-labelledby="desktop-widgets-title" className="flex flex-col gap-3">
    <h2 id="desktop-widgets-title" className="text-[17px] font-semibold text-ink">{t("native.desktopWidgets.title")}</h2>
    <p className="text-[13px] text-ink-secondary">{t("native.desktopWidgets.hint")}</p>
    <div className="flex flex-wrap gap-2">
      {(["clock", "notes", "tasks"] as const).map(kind => <button type="button" key={kind} className="ui-button" disabled={busy}
        onClick={() => void run(() => bridge.open(kind))}>{t(`native.desktopWidgets.${kind}`)}</button>)}
      <button type="button" className="ui-button" disabled={busy} onClick={() => void run(() => bridge.import())}>{t("native.desktopWidgets.import")}</button>
    </div>
    {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
    {widgets.length > 0 && <ul className="divide-y divide-hairline rounded-xl border border-hairline">
      {widgets.map(widget => <li key={widget.id} className="flex flex-wrap items-center gap-2 p-3 text-[13px]">
        <span className="min-w-0 flex-1 truncate">{widget.name}</span>
        <button type="button" className="ui-button" disabled={busy} onClick={() => void run(() => bridge.pin(widget.id, !widget.pinned))}
          aria-pressed={widget.pinned}>{t("native.desktopWidgets.onTop")}</button>
        <button type="button" className="ui-button" disabled={busy} onClick={() => void run(() => bridge.open(widget.id))}>
          {t("native.desktopWidgets.show")}</button>
        {widget.open && <button type="button" className="ui-button" disabled={busy} onClick={() => void run(() => bridge.close(widget.id))}>{t("native.desktopWidgets.hide")}</button>}
        {widget.kind === "custom" && <button type="button" className="ui-button" disabled={busy}
          onClick={() => void run(() => bridge.remove(widget.id))}>{t("native.desktopWidgets.remove")}</button>}
      </li>)}
    </ul>}
  </section>;
}
