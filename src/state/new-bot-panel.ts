import { useSyncExternalStore } from "react";

let open = false;
let section: string | undefined;
const listeners = new Set<() => void>();
const emit = () => { for (const listener of listeners) listener(); };

export function newBotPanelOpen(): boolean { return open; }
export function newBotPanelSection(): string | undefined { return section; }

export function openNewBotPanel(nextSection?: string): void {
  open = true;
  section = nextSection;
  emit();
}

export function closeNewBotPanel(): void {
  if (!open && section === undefined) return;
  open = false;
  section = undefined;
  emit();
}

export function useNewBotPanel(): { open: boolean; section?: string } {
  const snapshot = useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => `${open ? "1" : "0"}\n${section ?? ""}`,
    () => "0\n",
  );
  const [flag, next] = snapshot.split("\n");
  return { open: flag === "1", ...(next ? { section: next } : {}) };
}
