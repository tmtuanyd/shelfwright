import { useEffect } from "react";
import { encodeDesign } from "@/domain/code";
import { useConfiguratorStore } from "./store";

/**
 * Keeps the address bar on a link to the present design, so copying the address shares it and
 * a reload keeps it. Only finished changes count, and they replace the entry: the browser's
 * back button leaves the designer rather than undoing one change.
 */
export function useAddressSync(): void {
  const store = useConfiguratorStore();
  useEffect(
    () =>
      store.subscribe((state, before) => {
        if (state.history.present === before.history.present) return;
        window.history.replaceState(null, "", `/d/${encodeDesign(state.history.present)}`);
      }),
    [store],
  );
}

/** Ctrl or Cmd with Z, and with Shift to redo. Text fields keep their own undo. */
export function useUndoKeys(): void {
  const store = useConfiguratorStore();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isTyping = event.target instanceof HTMLInputElement && event.target.type === "number";
      if (isTyping || !(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      const { undo, redo } = store.getState();
      if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (key === "y") {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store]);
}
