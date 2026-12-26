// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { Bot } from "@/state/store";
import { loadLocale, setLocale } from "@/lib/i18n";

const picker = vi.hoisted(() => ({ props: null as null | { contained?: boolean; setsBotModel?: boolean; bot?: Bot } }));
vi.mock("./Avatar", () => ({ BotAvatar: () => null }));
vi.mock("./ModelPicker", () => ({ ModelPicker: (props: { contained?: boolean; setsBotModel?: boolean; bot?: Bot }) => { picker.props = props; return null; } }));
vi.mock("@/state/store", async (importOriginal) => {
  const store = await importOriginal<typeof import("@/state/store")>();
  return {
    ...store,
    useStore: () => ({
      state: { ...store.initialState, bots: [] },
      dispatch: vi.fn(),
      flushBotPatches: async () => undefined,
      refreshInstances: async () => undefined,
      refreshModels: async () => undefined,
    }),
  };
});
const { CompactBotEditor } = await import("./CompactBotIdentity");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
it("saves the same selected shape and color when editing and preserves them on reopening", async () => {
  setLocale("en");
  const host = document.createElement("div"), root = createRoot(host), save = vi.fn(), close = vi.fn();
  const bot = { id: "one", name: "Personal bot", description: "", soul: "", color: "purple", mascotBody: "cursor", modelSelection: { instanceId: "claude", model: "sonnet" } } as Bot;
  const draw = (value: Bot) => root.render(createElement(CompactBotEditor, { bot: value, onSave: save, onClose: close, onMore: vi.fn() }));
  try {
    await act(async () => draw(bot));
    expect(picker.props).toMatchObject({ contained: true, setsBotModel: true, bot: { id: "one", modelSelection: { instanceId: "claude", model: "sonnet" } } });
    const shape = host.querySelector<HTMLButtonElement>('[aria-label="Circle"]')!;
    await act(async () => shape.click());
    const blue = host.querySelector<HTMLButtonElement>('[aria-label="blue"]')!;
    await act(async () => blue.click());
    await act(async () => [...host.querySelectorAll("button")].find(button => button.textContent === "Save")!.click());
    expect(save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ mascotBody: "circle", color: "blue", mascotMaterial: "matte", mascotFaceColor: "black", avatarCrop: "mascot" }));
    expect(host.textContent).toContain("Default model");
    expect(host.textContent).toContain("Blurb");
    expect(host.querySelector("textarea")).not.toBeNull();
    await act(async () => root.render(null));
    await act(async () => draw({ ...bot, ...save.mock.calls[0][0] }));
    expect(host.querySelector('[aria-label="Circle"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(host.querySelector('[aria-label="blue"]')?.getAttribute("aria-pressed")).toBe("true");
    await act(async () => [...host.querySelectorAll("button")].find(button => button.textContent === "Cancel")!.click());
    expect(close).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledOnce();
  } finally { await act(async () => root.unmount()); }
});


it.each(["en", "my"])("shows the delete action in %s without saving or deleting on its own", async language => {
  await loadLocale(language);
  const host = document.createElement("div"), root = createRoot(host);
  const requestDelete = vi.fn(), save = vi.fn();
  const bot = { id: "delete-fixture", name: "Disposable bot", color: "blue", description: "", soul: "", modelSelection: { instanceId: "claude", model: "sonnet" } } as Bot;
  try {
    await act(async () => root.render(createElement(CompactBotEditor, { bot, onSave: save, onClose: vi.fn(), onMore: vi.fn(), onDelete: requestDelete })));
    const label = language === "my" ? "ဘော့ဖျက်ရန်" : "Delete bot";
    const button = [...host.querySelectorAll("button")].find(candidate => candidate.textContent === label);
    expect(button).toBeDefined();
    expect(requestDelete).not.toHaveBeenCalled();
    await act(async () => button!.click());
    expect(requestDelete).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    setLocale("en");
  }
});
