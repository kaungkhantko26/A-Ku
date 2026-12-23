import { useState } from "react";
import { t } from "@/lib/i18n";
import { SettingRow } from "./SettingsPrimitives";

const size = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function StorageCleanerSettings() {
  const cleaner = window.ogb?.storageCache;
  const [bytes, setBytes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  if (!cleaner) return null;
  const run = async (clean: boolean) => {
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const result = await cleaner(clean);
      setBytes(result.usedBytes);
      if (clean) setMessage(t("settings.cleaner.done", { size: size(result.freedBytes) }));
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  return <SettingRow title={t("settings.cleaner.title")}
    subtitle={<>{t("settings.cleaner.help")}{bytes !== null && <span className="block">{t("settings.cleaner.used", { size: size(bytes) })}</span>}</>}
    message={message ? <p role={failed ? "alert" : "status"}>{message}</p> : null}>
    <button type="button" className="ui-button" disabled={busy} onClick={() => void run(bytes !== null)}>
      {t(busy ? "settings.cleaner.busy" : bytes === null ? "settings.cleaner.scan" : "settings.cleaner.clean")}
    </button>
  </SettingRow>;
}
