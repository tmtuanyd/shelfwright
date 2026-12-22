"use client";

import type { KeyboardEvent } from "react";
import { allCompartments, sameRef, type CompartmentRef } from "@/domain/design";
import { issuesAt, type Issue } from "@/domain/rules";
import { useConfigurator, useDesign, useSelection } from "./store";

const FRONT_NAMES = { open: "open", door: "with a door", drawer: "with a drawer" } as const;

/**
 * A small front view to choose a compartment from. It does what clicking in 3D does, and works
 * with a keyboard, a screen reader, or no WebGL at all.
 */
export function CompartmentMap({ issues }: { issues: Issue[] }) {
  const design = useDesign();
  const selection = useSelection();
  const select = useConfigurator((state) => state.select);
  const first: CompartmentRef = { column: 0, row: 0 };

  const move = (event: KeyboardEvent, from: CompartmentRef) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    if (!step) return;
    event.preventDefault();
    const [across = 0, up = 0] = step;
    const column = Math.min(Math.max(from.column + across, 0), design.columns.length - 1);
    const rows = design.columns[column]?.compartments.length ?? 1;
    const next = { column, row: Math.min(Math.max(from.row + up, 0), rows - 1) };
    select(next);
    document.getElementById(mapId(next))?.focus();
  };

  return (
    <div
      role="group"
      aria-label="Compartments, seen from the front"
      className="mx-auto flex gap-[3px] rounded-md bg-ink/75 p-[3px]"
      // As high as 9rem, or as wide as the column allows, in the proportions of the unit.
      style={{ width: `min(100%, ${(9 * design.width) / design.height}rem)`, aspectRatio: `${design.width} / ${design.height}` }}
    >
      {design.columns.map((column, columnIndex) => (
        <div key={columnIndex} className="flex min-w-0 flex-col-reverse gap-[3px]" style={{ flex: column.width }}>
          {allCompartments(design)
            .filter(({ ref }) => ref.column === columnIndex)
            .map(({ ref, compartment }) => {
              const isSelected = sameRef(ref, selection);
              const isBlocked = issuesAt(issues, ref).some((issue) => issue.severity === "blocker");
              return (
                <button
                  key={ref.row}
                  id={mapId(ref)}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`Column ${ref.column + 1}, compartment ${ref.row + 1} from the floor, ${FRONT_NAMES[compartment.front]}, ${column.width} by ${compartment.height} mm${isBlocked ? ", needs attention" : ""}`}
                  // One stop in the tab order. Arrow keys move inside.
                  tabIndex={sameRef(ref, selection ?? first) ? 0 : -1}
                  onClick={() => select(isSelected ? null : ref)}
                  onKeyDown={(event) => move(event, ref)}
                  style={{ flex: compartment.height }}
                  className={`relative min-h-0 rounded-[2px] transition-colors duration-150 focus-visible:z-10 focus-visible:outline-mark ${
                    isSelected ? "bg-mark" : isBlocked ? "bg-alert" : "bg-paper hover:bg-wall"
                  }`}
                >
                  {compartment.front !== "open" && (
                    <span
                      aria-hidden
                      className={`absolute rounded-full bg-on-mark/70 dark:bg-current ${compartment.front === "door" ? "top-1/2 right-1 h-2 w-[3px] -translate-y-1/2" : "top-1/2 left-1/2 h-[3px] w-2.5 -translate-1/2"}`}
                    />
                  )}
                </button>
              );
            })}
        </div>
      ))}
    </div>
  );
}

function mapId(ref: CompartmentRef): string {
  return `compartment-${ref.column}-${ref.row}`;
}
