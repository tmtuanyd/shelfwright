"use client";

import { LIMITS } from "@/domain/catalog";
import type { Design, Dimension } from "@/domain/design";
import { setDepth, setHeight, setWidth } from "@/domain/edit";
import type { Move } from "@/domain/move";
import { dimensionRange } from "@/domain/rules";
import { MeasureField } from "./MeasureField";
import { useConfigurator, useDesign } from "./store";

const LABELS: Record<Dimension, string> = { width: "Width", height: "Height", depth: "Depth" };
const SETTERS = { width: setWidth, height: setHeight, depth: setDepth } satisfies Record<Dimension, (design: Design, mm: number) => Design>;

/** Sets an outside size as near to the wish as the layout allows, with the reason when it falls short. */
function resize(design: Design, dimension: Dimension, wanted: number): Move {
  const { min, max } = dimensionRange(design, dimension);
  const stoppedBy = wanted < min.mm ? min : wanted > max.mm ? max : null;
  return { design: SETTERS[dimension](design, stoppedBy?.mm ?? wanted), stoppedBy };
}

export function RulerField({ dimension }: { dimension: Dimension }) {
  const design = useDesign();
  // While dragging, start from the finished design each time. Otherwise a drag down and back up
  // would squeeze the shelves on the way and not restore them.
  const settled = useConfigurator((state) => state.history.present);
  const preview = useConfigurator((state) => state.preview);
  const commit = useConfigurator((state) => state.commit);
  const { min, max } = LIMITS[dimension];
  const range = max - min;
  const ticks = Array.from({ length: Math.floor(range / 100) + 1 }, (_, index) => min + index * 100);

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium" aria-hidden>
          {LABELS[dimension]}
        </span>
        <MeasureField
          label={`${LABELS[dimension]} in millimetres`}
          hideLabel
          value={design[dimension]}
          onSubmit={(size) => {
            preview(resize(settled, dimension, size));
            commit();
          }}
        />
      </div>
      <div className="relative">
        <div className="ruler-scale" aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} className="ruler-tick" data-long={tick % 500 === 0 || undefined} style={{ left: `${((tick - min) / range) * 100}%` }} />
          ))}
        </div>
        <input
          type="range"
          className="ruler relative"
          aria-label={LABELS[dimension]}
          aria-valuetext={`${design[dimension]} millimetres`}
          min={min}
          max={max}
          step={10}
          value={design[dimension]}
          onChange={(event) => preview(resize(settled, dimension, Number(event.target.value)))}
          onPointerUp={commit}
          onPointerCancel={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
      </div>
    </div>
  );
}
