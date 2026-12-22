"use client";

import { compartmentAt, type CompartmentRef, type Front } from "@/domain/design";
import { addShelf, canAddShelf, canSplitColumn, copyColumnToAll, removeColumn, removeShelf, setBack, setFront, splitColumn } from "@/domain/edit";
import { resizeColumn, resizeCompartment } from "@/domain/move";
import { frontProblem } from "@/domain/rules";
import { IconButton, QuietButton, Segmented, Toggle } from "@/ui/buttons";
import { CloseIcon } from "@/ui/icons";
import { MeasureField } from "./MeasureField";
import { ViewSwitches } from "./Stage";
import { useConfigurator, useDesign, useSelection } from "./store";

const FRONTS: { value: Front; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "door", label: "Door" },
  { value: "drawer", label: "Drawer" },
];

/** Under the stage: what can be done with the selection, or how to look at the unit. */
export function Dock() {
  const selection = useSelection();
  return selection ? <Editor selection={selection} /> : <ViewSwitches />;
}

/** Everything that can be done to the selected compartment, close to where it was clicked. */
function Editor({ selection }: { selection: CompartmentRef }) {
  const design = useDesign();
  const { apply, preview, commit, select } = useConfigurator((state) => state);
  const compartment = compartmentAt(design, selection);
  const column = design.columns[selection.column];
  if (!compartment || !column) return null;

  const hasOneColumn = design.columns.length === 1;
  const hasOneCompartment = column.compartments.length === 1;
  const choices = FRONTS.map((choice) => ({ ...choice, problem: frontProblem(design, selection, choice.value) }));
  const problem = choices.find((choice) => choice.problem && choice.value !== compartment.front)?.problem;

  return (
    <section aria-label="Selected compartment" className="relative rounded-xl bg-paper p-3 shadow-[0_12px_32px_-12px_#231f2966] xl:py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <Segmented name="front" legend="Front" value={compartment.front} choices={choices} onChange={(front) => apply((d) => setFront(d, selection, front))} />
        <Toggle label="Back" checked={compartment.back} onChange={() => apply((d) => setBack(d, selection, !compartment.back))} />
        <MeasureField
          label="W"
          value={column.width}
          lockedBecause={hasOneColumn ? "With one column, the width of the unit decides this." : undefined}
          onSubmit={(size) => {
            preview(resizeColumn(design, selection.column, size));
            commit();
          }}
        />
        <MeasureField
          label="H"
          value={compartment.height}
          lockedBecause={hasOneCompartment ? "Without shelves, the height of the unit decides this." : undefined}
          onSubmit={(size) => {
            preview(resizeCompartment(design, selection, size));
            commit();
          }}
        />
        {problem && <p className="max-w-[17rem] flex-1 basis-32 text-xs leading-snug text-ink-soft">{problem}</p>}
        <IconButton label="Close compartment" className="ml-auto max-sm:absolute max-sm:top-2 max-sm:right-2" onClick={() => select(null)}>
          <CloseIcon />
        </IconButton>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <QuietButton disabled={!canAddShelf(design, selection)} onClick={() => apply((d) => addShelf(d, selection))}>
          Add shelf
        </QuietButton>
        <QuietButton disabled={hasOneCompartment} onClick={() => apply((d) => removeShelf(d, selection))}>
          Remove shelf
        </QuietButton>
        <QuietButton disabled={!canSplitColumn(design, 2)} onClick={() => apply((d) => splitColumn(d, selection.column, 2))}>
          Split column
        </QuietButton>
        <QuietButton disabled={hasOneColumn} onClick={() => apply((d) => removeColumn(d, selection.column))}>
          Remove column
        </QuietButton>
        <QuietButton disabled={hasOneColumn} onClick={() => apply((d) => copyColumnToAll(d, selection.column))}>
          Repeat across
        </QuietButton>
      </div>
    </section>
  );
}
