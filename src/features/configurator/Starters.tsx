"use client";

import { encodeDesign } from "@/domain/code";
import { STARTERS } from "@/domain/starters";
import { Elevation } from "@/ui/Elevation";
import { useConfigurator, useDesign } from "./store";

const TALLEST = Math.max(...STARTERS.map(({ design }) => design.height));

/** Starting designs, drawn to one scale so their sizes can be compared. */
export function Starters() {
  const current = encodeDesign(useDesign());
  const { apply, select } = useConfigurator((state) => state);
  return (
    <ul className="flex gap-1 overflow-x-auto lg:grid lg:overflow-visible">
      {STARTERS.map(({ id, name, use, design }) => (
        <li key={id} className="shrink-0 lg:min-w-0">
          <button
            type="button"
            aria-pressed={encodeDesign(design) === current}
            onClick={() => {
              select(null);
              apply(() => design);
            }}
            className="group pressable flex w-full flex-col items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-ink/7 aria-pressed:bg-ink/10 lg:flex-row lg:gap-3.5"
          >
            <span className="grid h-11 w-13 shrink-0 place-items-end justify-center">
              <span style={{ height: `${(design.height / TALLEST) * 2.75}rem`, aspectRatio: `${design.width} / ${design.height}` }}>
                <Elevation design={design} className="block h-full w-full" />
              </span>
            </span>
            <span>
              <span className="block text-sm font-medium whitespace-nowrap">{name}</span>
              <span className="hidden text-xs leading-snug whitespace-nowrap text-ink-soft lg:block">{use}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
