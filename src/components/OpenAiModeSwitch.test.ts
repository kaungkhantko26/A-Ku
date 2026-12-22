import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { expect, it, vi } from "vitest";
import type { InstanceInfo } from "@/state/store";
import { OpenAiModeSwitch } from "./OpenAiModeSwitch";
const instance = (instanceId: string, driverKind: string): InstanceInfo => ({ instanceId, driverKind, displayName: instanceId, snapshot: { state: "available", authenticated: true }, models: { default: "fixture", options: [{ id: "fixture", label: "Fixture" }] } });
function buttons(node: ReactNode): ReactElement<{ onClick: () => void; disabled: boolean; "aria-pressed": boolean }>[] {
  return Children.toArray(node).flatMap(child => !isValidElement<{ children: ReactNode }>(child) ? [] : child.type === "button" ? [child as never] : buttons(child.props.children));
}
it("switches the selected bot between independent Codex and ChatGPT instances", () => {
  const agent = instance("codex", "codex"), chat = instance("chatgpt", "chatgptChat");
  const onPick = vi.fn(), onSetUp = vi.fn();
  const [agentButton, chatButton] = buttons(OpenAiModeSwitch({ instances: [agent, chat], selected: "codex", busy: false, onPick, onSetUp }));
  expect(agentButton.props["aria-pressed"]).toBe(true);
  expect(chatButton.props["aria-pressed"]).toBe(false);
  chatButton.props.onClick();
  expect(onPick).toHaveBeenCalledWith(chat, "fixture");
  expect(onSetUp).not.toHaveBeenCalled();
});
it("opens ChatGPT account setup when signed out and prevents switching while busy", () => {
  const chat = instance("chatgpt", "chatgptChat"); chat.snapshot = { state: "available", authenticated: false };
  const onPick = vi.fn(), onSetUp = vi.fn();
  const options = { instances: [chat], selected: "codex", busy: false, onPick, onSetUp };
  buttons(OpenAiModeSwitch(options))[1].props.onClick();
  expect(onSetUp).toHaveBeenCalledWith(chat, false);
  expect(onPick).not.toHaveBeenCalled();
  expect(buttons(OpenAiModeSwitch({ ...options, busy: true })).every(button => button.props.disabled)).toBe(true);
});
