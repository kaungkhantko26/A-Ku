// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DesktopWidgetsSection } from "./DesktopWidgetsSection";
import { setLocale } from "@/lib/i18n";

let host: HTMLDivElement, root: Root;
beforeEach(() => { setLocale("en"); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(() => root.unmount()); host.remove(); Object.defineProperty(window, "ogb", { configurable: true, value: undefined }); });
const click = async (text: string) => { const button = [...host.querySelectorAll("button")].find(node => node.textContent === text); expect(button).toBeDefined(); await act(async () => button!.click()); };

it("opens a clock, toggles its pin and hides the desktop panel", async () => {
  const rows = [{ id: "clock", name: "Clock", kind: "clock", pinned: true, open: true }];
  const bridge = { list: vi.fn(async () => []), open: vi.fn(async () => rows), pin: vi.fn(async () => [{ ...rows[0]!, pinned: false }]), close: vi.fn(async () => [{ ...rows[0]!, open: false }]), import: vi.fn(), remove: vi.fn() };
  Object.defineProperty(window, "ogb", { configurable: true, value: { desktopWidgets: bridge } });
  await act(async () => root.render(createElement(DesktopWidgetsSection)));
  await click("Clock"); expect(bridge.open).toHaveBeenCalledWith("clock");
  await click("Keep on top"); expect(bridge.pin).toHaveBeenCalledWith("clock", false);
  await click("Hide"); expect(bridge.close).toHaveBeenCalledWith("clock");
  expect([...host.querySelectorAll("button")].some(node => node.textContent === "Show")).toBe(true);
});

it("shows import failures and allows another attempt", async () => {
  const bridge = { list: async () => [], import: vi.fn(async () => { throw Error("Choose a regular HTML file up to 1 MB."); }) };
  Object.defineProperty(window, "ogb", { configurable: true, value: { desktopWidgets: bridge } });
  await act(async () => root.render(createElement(DesktopWidgetsSection)));
  await click("Import HTML widget…"); expect(host.querySelector('[role="alert"]')?.textContent).toContain("1 MB");
  expect(host.querySelector("button")?.disabled).toBe(false);
});

it("does not offer native widget controls on the website", async () => {
  Object.defineProperty(window, "ogb", { configurable: true, value: undefined });
  await act(async () => root.render(createElement(DesktopWidgetsSection)));
  expect(host.textContent).toBe("");
});
