import { useState } from "react";
import { t } from "@/lib/i18n";
import { KEY_FIELD } from "./keys/KeyRow";
import { OllamaServer } from "./OllamaServer";
import { useAddServer } from "./GlmServer";
import { Select } from "./Select";

const PLACEHOLDER_KEY = "local";

/** Connect Ollama or another OpenAI-compatible Local LLM from the model picker. One connection is shared by every bot. */
export function LocalLlmSetup({ onAdded }: { onAdded: (id: string) => void }) {
  const [kind, setKind] = useState<"ollama" | "compat">("ollama");
  const [url, setUrl] = useState("http://127.0.0.1:1234/v1");
  const [key, setKey] = useState("");
  const [models, setModels] = useState("");
  const { busy, error, add } = useAddServer();

  return (
    <div data-local-llm-setup className="flex flex-col gap-3 px-3 py-3">
      <h2 className="text-[14px] font-semibold text-ink">{t("model.rail.local")}</h2>
      <p className="text-[12px] leading-4 text-ink-secondary">{t("apiInstances.subtitle")}</p>
      <Select value={kind} onChange={(event) => setKind(event.target.value === "compat" ? "compat" : "ollama")} aria-label={t("model.rail.local")}>
        <option value="ollama">{t("ollama.title")}</option>
        <option value="compat">{t("keys.purpose.openaiCompat")}</option>
      </Select>
      {kind === "ollama" ? <OllamaServer visible onAdded={onAdded} /> : (
        <form className="flex flex-col gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (busy || !url.trim()) return;
          const ids = models.split(/[\s,]+/).map((id) => id.trim()).filter(Boolean);
          void add({
            displayName: t("model.rail.local"),
            url: url.trim(),
            key: key.trim() || PLACEHOLDER_KEY,
            local: true,
            ...(ids.length ? { models: ids } : {}),
          }, onAdded);
        }}>
          <label className="flex flex-col gap-1 text-[13px] text-ink-secondary">
            {t("apiInstances.url")}
            <input type="url" value={url} onChange={(event) => setUrl(event.target.value)} spellCheck={false} disabled={busy} className={KEY_FIELD} />
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-ink-secondary">
            {t("apiInstances.key")}
            <input type="password" value={key} onChange={(event) => setKey(event.target.value)} autoComplete="off" disabled={busy} className={KEY_FIELD} />
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-ink-secondary">
            {t("apiInstances.models")}
            <input value={models} onChange={(event) => setModels(event.target.value)} spellCheck={false} disabled={busy} className={KEY_FIELD} />
          </label>
          <p className="text-[12px] leading-4 text-ink-tertiary">{t("apiInstances.modelsHint")}</p>
          <button type="submit" disabled={busy || !url.trim()} className="ui-button self-end">{t(busy ? "apiInstances.adding" : "apiInstances.add")}</button>
          {error && <p role="alert" className="text-[12px] text-danger">{error}</p>}
        </form>
      )}
    </div>
  );
}
