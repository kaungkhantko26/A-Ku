// @vitest-environment happy-dom
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { InstanceInfo } from "@/state/store";
const f = vi.hoisted(() => ({ api: vi.fn(), refreshInstances: vi.fn(), refreshModels: vi.fn() }));
vi.mock("@/state/store", () => ({ api: f.api }));
vi.mock("@/state/store-select", () => ({ useStoreActions: () => f }));
vi.mock("@/components/ClaudeSignIn", () => ({ useClaudeSignInWay: () => "in-app", claudeSignInLink: () => null }));
const { useSignInPill } = await import("./SignInPill");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
it("releases installation controls while model discovery is pending, including effect reactivation", async () => {
  f.api.mockResolvedValue({});
  f.refreshInstances.mockImplementation(() => new Promise(() => {}));
  f.refreshModels.mockImplementation(() => new Promise(() => {}));
  const host = document.createElement("div"), root = createRoot(host);
  let pill!: ReturnType<typeof useSignInPill>;
  function Harness() {
    pill = useSignInPill({ instanceId: "opencodeGo", driverKind: "opencodeGo", snapshot: { state: "unavailable" } } as InstanceInfo);
    return createElement("span", null, pill.slot.kind);
  }
  try {
    await act(async () => root.render(createElement(StrictMode, null, createElement(Harness))));
    await act(async () => { await pill.install(); });
    expect(host.textContent).toBe("start");
    expect(f.refreshInstances).toHaveBeenCalledWith({ cached: true });
    expect(f.refreshModels).toHaveBeenCalledWith("opencodeGo");
    expect(f.api).toHaveBeenCalledWith("/api/instances/opencodeGo/install", { method: "POST", timeoutMs: 120_000 });
  } finally { await act(async () => root.unmount()); }
});
