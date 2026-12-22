"use client";

import { useState } from "react";
import { BASES, FINISHES, LIMITS, MATERIALS, type BaseId, type FinishId, type MaterialId } from "@/domain/catalog";
import { materialOf } from "@/domain/design";
import { canSplitColumn, evenColumns, setAllBacks, setBase, setColumnCount, setFinish } from "@/domain/edit";
import { longestSpan, type Issue } from "@/domain/rules";
import { IconButton, QuietButton, Segmented } from "@/ui/buttons";
import { formatNumber } from "@/ui/format";
import { MinusIcon, PlusIcon } from "@/ui/icons";
import { CompartmentMap } from "./CompartmentMap";
import { RulerField } from "./RulerField";
import { useConfigurator, useDesign } from "./store";

const FINISH_IDS = Object.keys(FINISHES) as FinishId[];
const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[];
const BASE_IDS = Object.keys(BASES) as BaseId[];

export function Inspector({ issues }: { issues: Issue[] }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-9">
      <section aria-labelledby="size-title" className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <h2 id="size-title" className="text-lg font-semibold">
          Size
        </h2>
        <RulerField dimension="width" />
        <RulerField dimension="height" />
        <RulerField dimension="depth" />
      </section>
      <Layout issues={issues} />
      <Material />
      <Base />
    </div>
  );
}

function Layout({ issues }: { issues: Issue[] }) {
  const design = useDesign();
  const apply = useConfigurator((state) => state.apply);
  const count = design.columns.length;
  const hasAllBacks = design.columns.every((column) => column.compartments.every((compartment) => compartment.back));
  return (
    <section aria-labelledby="layout-title" className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex items-center justify-between">
        <h2 id="layout-title" className="text-lg font-semibold">
          Layout
        </h2>
        <div className="flex items-center">
          <IconButton label="One column fewer" disabled={count === 1} onClick={() => apply((d) => setColumnCount(d, count - 1))}>
            <MinusIcon />
          </IconButton>
          <span className="figures min-w-20 text-center font-semibold" aria-live="polite">
            {count} {count === 1 ? "column" : "columns"}
          </span>
          <IconButton label="One column more" disabled={count === LIMITS.columns || !canSplitColumn(design, 2)} onClick={() => apply((d) => setColumnCount(d, count + 1))}>
            <PlusIcon />
          </IconButton>
        </div>
      </div>
      <CompartmentMap issues={issues} />
      <p className="text-center text-xs text-ink-soft">Choose a compartment here or on the shelving to change it.</p>
      <div className="grid grid-cols-2 gap-2">
        <QuietButton disabled={count === 1} onClick={() => apply(evenColumns)}>
          Even columns
        </QuietButton>
        <QuietButton onClick={() => apply((d) => setAllBacks(d, !hasAllBacks))}>{hasAllBacks ? "Remove backs" : "Add all backs"}</QuietButton>
      </div>
    </section>
  );
}

function Material() {
  const design = useDesign();
  const apply = useConfigurator((state) => state.apply);
  const chosen = FINISHES[design.finish];
  const material = materialOf(design);
  /** Going back to a material brings back the finish last used on it. */
  const [lastFinish, setLastFinish] = useState<Partial<Record<MaterialId, FinishId>>>({});

  const choose = (finish: FinishId) => {
    setLastFinish((last) => ({ ...last, [FINISHES[finish].material]: finish }));
    apply((d) => setFinish(d, finish));
  };
  const chooseMaterial = (id: MaterialId) => {
    const finish = lastFinish[id] ?? FINISH_IDS.find((candidate) => FINISHES[candidate].material === id);
    if (finish) choose(finish);
  };

  return (
    <section aria-labelledby="material-title" className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <h2 id="material-title" className="text-lg font-semibold">
        Material
      </h2>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Board</legend>
        {MATERIAL_IDS.map((id) => (
          <label
            key={id}
            className="pressable flex min-h-11 cursor-pointer items-center rounded-lg border border-line-strong px-3 font-medium hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-wall has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <input type="radio" name="material" className="sr-only" checked={chosen.material === id} onChange={() => chooseMaterial(id)} />
            {MATERIALS[id].name}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap items-center gap-2.5">
        <legend className="sr-only">Finish</legend>
        {FINISH_IDS.filter((id) => FINISHES[id].material === chosen.material).map((id) => (
          <label
            key={id}
            title={FINISHES[id].name}
            className="pressable size-10 cursor-pointer rounded-full border-2 border-transparent bg-clip-content p-[3px] hover:border-line-strong has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
            style={{ backgroundColor: FINISHES[id].colour }}
          >
            <input type="radio" name="finish" className="sr-only" checked={design.finish === id} onChange={() => choose(id)} />
            <span className="sr-only">{FINISHES[id].name}</span>
          </label>
        ))}
        <span className="ml-1 font-medium">{chosen.name}</span>
      </fieldset>
      <p className="text-sm text-ink-soft">
        {material.summary} Shelves up to <span className="figures">{formatNumber(longestSpan(material))}</span> mm.
      </p>
    </section>
  );
}

function Base() {
  const design = useDesign();
  const apply = useConfigurator((state) => state.apply);
  return (
    <section aria-labelledby="base-title" className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <h2 id="base-title" className="text-lg font-semibold">
        Base
      </h2>
      <Segmented
        name="base"
        legend="Base"
        value={design.base}
        choices={BASE_IDS.map((id) => ({ value: id, label: BASES[id].name }))}
        onChange={(base) => apply((d) => setBase(d, base))}
      />
      <p className="text-sm text-ink-soft">{BASES[design.base].summary}.</p>
    </section>
  );
}
