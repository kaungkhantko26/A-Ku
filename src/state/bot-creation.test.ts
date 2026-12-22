import { describe, expect, it } from "vitest";
import { initialState, reducer, type Bot } from "./store";


describe("New bot", () => {
  it("opens the create panel instead of making a bot at once", () => {
    expect(reducer(initialState, { type: "newBot" })).toMatchObject({ newBotOpen: true, settingsOpen: false });
    expect(reducer({ ...initialState, newBotOpen: true }, { type: "closeNewBot" })).toMatchObject({ newBotOpen: false });
    expect(reducer(initialState, { type: "newBot", section: "Sales", preserveSelection: true })).toMatchObject({ newBotOpen: true, newBotSection: "Sales" });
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
    expect(reducer(start, { type: "newBot" })).toMatchObject({ newBotOpen: true, settingsOpen: false, appSettingsOpen: false, pluginsOpen: false, shortcutsOpen: false, computerOpen: true });
    expect(reducer(start, { type: "newBot", section: "Sales", preserveSelection: true })).toMatchObject({ newBotOpen: true, newBotSection: "Sales", settingsOpen: true });
  });

  it("opens the requested Plugins surface and remembers it on reopen", () => {
    const next = reducer({ ...initialState, settingsOpen: true }, { type: "togglePlugins", open: true, surface: "mcp" });
    expect(next).toMatchObject({ pluginsOpen: true, pluginsSurface: "mcp", settingsOpen: false });
    const closed = reducer(next, { type: "togglePlugins", open: false });
    expect(reducer(closed, { type: "togglePlugins", open: true })).toMatchObject({ pluginsSurface: "mcp" });
  });
});
