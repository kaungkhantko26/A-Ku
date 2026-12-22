// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { Bot } from "@/state/store";
import { setLocale } from "@/lib/i18n";
vi.mock("./Avatar", () => ({ BotAvatar: () => null }));
const { CompactBotEditor } = await import("./CompactBotIdentity");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
it("saves the same selected shape and color when editing and preserves them on reopening", async () => {
  setLocale("en");
  const host = document.createElement("div"), root = createRoot(host), save = vi.fn(), close = vi.fn();
  const bot = { id: "one", name: "Personal bot", color: "purple", mascotBody: "cursor" } as Bot;
  const draw = (value: Bot) => root.render(createElement(CompactBotEditor, { bot: value, onSave: save, onClose: close, onMore: vi.fn() }));
  try {
    await act(async () => draw(bot));
    const shape = host.querySelector<HTMLButtonElement>('[aria-label="Circle"]')!;
    await act(async () => shape.click());
    const blue = host.querySelector<HTMLButtonElement>('[aria-label="blue"]')!;
    await act(async () => blue.click());
    await act(async () => [...host.querySelectorAll("button")].find(button => button.textContent === "Save")!.click());
    expect(save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ mascotBody: "circle", color: "blue", mascotMaterial: "matte", mascotFaceColor: "black", avatarCrop: "mascot" }));
    await act(async () => root.render(null));
    await act(async () => draw({ ...bot, ...save.mock.calls[0][0] }));
    expect(host.querySelector('[aria-label="Circle"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(host.querySelector('[aria-label="blue"]')?.getAttribute("aria-pressed")).toBe("true");
    await act(async () => [...host.querySelectorAll("button")].find(button => button.textContent === "Cancel")!.click());
    expect(close).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledOnce();
  } finally { await act(async () => root.unmount()); }
});
