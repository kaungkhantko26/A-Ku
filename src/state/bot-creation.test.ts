import { createElement, type Dispatch } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initialState, reducer, StoreProvider, useStore, type Action, type Bot } from "./store";
import { closeNewBotPanel, newBotPanelOpen, newBotPanelSection, openNewBotPanel } from "./new-bot-panel";

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

function mount(request: typeof fetch) {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("window", {});
  let dispatch!: Dispatch<Action>;
  function Capture() { dispatch = useStore().dispatch; return null; }
  renderToStaticMarkup(createElement(StoreProvider, null, createElement(Capture)));
  return dispatch;
}
afterEach(() => { closeNewBotPanel(); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("New bot", () => {
  const defaults = { defaults: { profile: {}, memory: {}, skills: [], routines: [] }, modelSelection: { instanceId: "claude", model: "sonnet" }, suggestedName: "Scout" };
  const server = () => vi.fn<typeof fetch>(async (input) => String(input) === "/api/bot-defaults" ? response(defaults) : response({}));
  const creates = (request: ReturnType<typeof server>) => request.mock.calls.filter(([path, init]) => path === "/api/bots" && init?.method === "POST").length;

  it("opens the create panel instead of making a bot at once", async () => {
    const request = server();
    const dispatch = mount(request);
    dispatch({ type: "newBot" });
    dispatch({ type: "newBot" });
    await flush();
    expect(newBotPanelOpen()).toBe(true);
    expect(creates(request)).toBe(0);
    closeNewBotPanel();
    expect(newBotPanelOpen()).toBe(false);
    openNewBotPanel("Sales");
    expect(newBotPanelSection()).toBe("Sales");
  });
});

describe("setup navigation", () => {
  it.each([false, true])("preserves the current selection only for nested team creation (%s)", preserveSelection => {
    const bot = { id: "created", name: "Scout", messages: [] } as unknown as Bot;
    const state = { ...initialState, activeView: "team-map" as const, selectedId: "existing" };
    const next = reducer(state, { type: "botAdded", bot, preserveSelection });
    expect(next.bots).toContain(bot);
    expect(next.activeView).toBe(preserveSelection ? "team-map" : "chat");
    expect(next.selectedId).toBe(preserveSelection ? "existing" : "created");
    expect(reducer(state, { type: "botAdded", bot })).toMatchObject({ activeView: "chat", selectedId: "created" });
  });

  it("puts the new bot's chat in front of any open settings, except from a department's own dialog", () => {
    const start = { ...initialState, settingsOpen: true, appSettingsOpen: true, pluginsOpen: true, shortcutsOpen: true, computerOpen: true };
    expect(reducer(start, { type: "newBot" })).toMatchObject({ settingsOpen: false, appSettingsOpen: false, pluginsOpen: false, shortcutsOpen: false, computerOpen: true });
    expect(reducer(start, { type: "newBot", section: "Sales", preserveSelection: true })).toBe(start);
  });

  it("opens the requested Plugins surface and remembers it on reopen", () => {
    const next = reducer({ ...initialState, settingsOpen: true }, { type: "togglePlugins", open: true, surface: "mcp" });
    expect(next).toMatchObject({ pluginsOpen: true, pluginsSurface: "mcp", settingsOpen: false });
    const closed = reducer(next, { type: "togglePlugins", open: false });
    expect(reducer(closed, { type: "togglePlugins", open: true })).toMatchObject({ pluginsSurface: "mcp" });
  });
});
