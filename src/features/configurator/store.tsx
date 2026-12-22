"use client";

import { createContext, use, useState, type ReactNode } from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import { compartmentAt, type CompartmentRef, type Design } from "@/domain/design";
import { record, redo, startHistory, undo, type History } from "@/domain/history";
import type { Move } from "@/domain/move";

export type View = { doorsOpen: boolean; takenApart: boolean; objects: boolean };

type ConfiguratorState = {
  history: History<Design>;
  /**
   * The design while a slider or board is being dragged. It is shown everywhere at once, but
   * enters the history as one step when the drag ends.
   */
  draft: Design | null;
  selection: CompartmentRef | null;
  /** The limit that last stopped a change, in plain words. */
  notice: string | null;
  view: View;
};

type ConfiguratorActions = {
  /** Applies a finished change as one undo step. */
  apply: (edit: (design: Design) => Design) => void;
  /** Shows a change in progress. */
  preview: (move: Move) => void;
  /** Turns the change in progress into one undo step. */
  commit: () => void;
  /** Drops the change in progress. */
  cancel: () => void;
  undo: () => void;
  redo: () => void;
  select: (ref: CompartmentRef | null) => void;
  toggleView: (part: keyof View) => void;
};

export type ConfiguratorStore = StoreApi<ConfiguratorState & ConfiguratorActions>;

function createConfiguratorStore(initial: Design): ConfiguratorStore {
  return createStore((set, get) => ({
    history: startHistory(initial),
    draft: null,
    selection: null,
    notice: null,
    view: { doorsOpen: false, takenApart: false, objects: true },

    apply: (edit) => {
      const { history, draft } = get();
      set({ history: record(history, edit(draft ?? history.present)), draft: null, notice: null });
    },
    preview: ({ design, stoppedBy }) => set({ draft: design, notice: stoppedBy?.why ?? null }),
    commit: () => {
      const { history, draft } = get();
      if (draft) set({ history: record(history, draft), draft: null });
    },
    cancel: () => set({ draft: null, notice: null }),
    undo: () => set({ history: undo(get().history), draft: null, notice: null }),
    redo: () => set({ history: redo(get().history), draft: null, notice: null }),
    select: (selection) => set({ selection }),
    toggleView: (part) => {
      const { view } = get();
      set({ view: { ...view, [part]: !view[part] } });
    },
  }));
}

const StoreContext = createContext<ConfiguratorStore | null>(null);

export function ConfiguratorProvider({ initial, children }: { initial: Design; children: ReactNode }) {
  const [store] = useState(() => createConfiguratorStore(initial));
  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useConfiguratorStore(): ConfiguratorStore {
  const store = use(StoreContext);
  if (!store) throw new Error("useConfigurator needs a ConfiguratorProvider");
  return store;
}

export function useConfigurator<T>(selector: (state: ConfiguratorState & ConfiguratorActions) => T): T {
  return useStore(useConfiguratorStore(), selector);
}

/** The design on screen: the change in progress, or the last finished one. */
export function shownDesign({ draft, history }: Pick<ConfiguratorState, "draft" | "history">): Design {
  return draft ?? history.present;
}

export function useDesign(): Design {
  return useConfigurator(shownDesign);
}

/** The selected compartment, or null when an edit has removed it. */
export function useSelection(): CompartmentRef | null {
  return useConfigurator((state) => (state.selection && compartmentAt(shownDesign(state), state.selection) ? state.selection : null));
}
