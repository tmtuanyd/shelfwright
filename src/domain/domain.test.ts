import { describe, expect, it } from "vitest";
import { FINISHES, LIMITS, MATERIALS, type FinishId } from "./catalog";
import { decodeDesign, encodeDesign, MAX_CODE_LENGTH } from "./code";
import { countFittings, cutList, cutListCsv } from "./cut-list";
import { allCompartments, distribute, fit, structureProblem, type Design, type Front } from "./design";
import * as edit from "./edit";
import { record, redo, startHistory, undo } from "./history";
import { boardTravel, moveBoard, resizeColumn, resizeCompartment } from "./move";
import { buildUnit, cutSize, type Part } from "./parts";
import { priceDesign } from "./price";
import { checkDesign, dimensionRange, frontProblem, isBuildable, longestSpan } from "./rules";
import { DEFAULT_STARTER, STARTERS } from "./starters";

/** Small seeded generator, so a failing walk can be replayed. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

function randomEdit(design: Design, random: () => number): Design {
  const pick = (count: number) => Math.floor(random() * count);
  const column = pick(design.columns.length);
  const ref = { column, row: pick(design.columns[column]?.compartments.length ?? 1) };
  const fronts: Front[] = ["open", "door", "drawer"];
  const finishes = Object.keys(FINISHES) as FinishId[];
  const edits: (() => Design)[] = [
    () => edit.setWidth(design, pick(3000)),
    () => edit.setHeight(design, pick(3000)),
    () => edit.setDepth(design, pick(800)),
    () => edit.setBase(design, (["plinth", "legs", "floor"] as const)[pick(3)] ?? "floor"),
    () => edit.setFinish(design, finishes[pick(finishes.length)] ?? "oak-natural"),
    () => edit.setFront(design, ref, fronts[pick(3)] ?? "open"),
    () => edit.setBack(design, ref, random() > 0.5),
    () => edit.addShelf(design, ref),
    () => edit.removeShelf(design, ref),
    () => edit.splitColumn(design, column, 2 + pick(2)),
    () => edit.removeColumn(design, column),
    () => edit.setColumnCount(design, 1 + pick(8)),
    () => edit.evenShelves(design, column),
    () => edit.copyColumnToAll(design, column),
    () => moveBoard(design, { kind: "divider", column }, pick(1500)).design,
    () => moveBoard(design, { kind: "shelf", below: ref }, pick(1500)).design,
    () => resizeColumn(design, column, pick(1500)).design,
    () => resizeCompartment(design, ref, pick(1500)).design,
  ];
  return edits[pick(edits.length)]?.() ?? design;
}

/** A long walk through every edit, giving a wide spread of designs. */
const walk: Design[] = (() => {
  const random = randomFrom(42);
  let design: Design = DEFAULT_STARTER.design;
  return Array.from({ length: 4000 }, () => (design = randomEdit(design, random)));
})();

function overlap(a: Part, b: Part): boolean {
  return (["x", "y", "z"] as const).every(
    (axis) => Math.abs(a.position[axis] - b.position[axis]) < (a.size[axis] + b.size[axis]) / 2 - 0.01,
  );
}

describe("design arithmetic", () => {
  it("shares millimetres in proportion, exactly and above the minimum", () => {
    expect(distribute([1, 1, 1], 100, 10)).toEqual([34, 33, 33]);
    expect(distribute([1, 98, 1], 100, 10)).toEqual([10, 80, 10]);
    expect(distribute([5, 1], 20, 10)).toEqual([10, 10]);
  });

  it("stays sound after any sequence of edits", () => {
    for (const design of walk) expect(structureProblem(design)).toBeNull();
  });

  it("leaves a sound design alone", () => {
    for (const design of walk.slice(0, 300)) expect(fit(design)).toEqual(design);
  });
});

describe("parts", () => {
  it("never puts two boards in the same place", () => {
    for (const design of walk.filter(isBuildable).slice(0, 150)) {
      const { parts } = buildUnit(design);
      const clashes = parts.flatMap((a, index) => parts.slice(index + 1).filter((b) => overlap(a, b)).map((b) => `${a.id} and ${b.id}`));
      expect(clashes, encodeDesign(design)).toEqual([]);
    }
  });

  it("fills the outside size exactly", () => {
    for (const design of walk.filter(isBuildable).slice(0, 500)) {
      const unit = buildUnit(design);
      const extent = (axis: "x" | "y" | "z", sign: 1 | -1) => sign * Math.max(...unit.parts.map((part) => sign * (part.position[axis] + (sign * part.size[axis]) / 2)));
      expect([extent("x", -1), extent("x", 1)]).toEqual([0, design.width]);
      expect(extent("y", 1)).toBe(design.height);
      expect([extent("z", -1), extent("z", 1)]).toEqual([0, design.depth]);
    }
  });

  it("gives every part a unique id", () => {
    const { parts, fixtures } = buildUnit(DEFAULT_STARTER.design);
    const ids = [...parts, ...fixtures].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("rules", () => {
  it("lets stiffer and thicker boards span further", () => {
    expect(longestSpan(MATERIALS.mdf)).toBeLessThan(longestSpan(MATERIALS.birch));
    expect(longestSpan(MATERIALS.birch)).toBeLessThan(longestSpan(MATERIALS.oak));
    expect(longestSpan(MATERIALS.oak) % 10).toBe(0);
  });

  it("blocks an over-long shelf and offers a fix that works", () => {
    const wide = fit({ ...DEFAULT_STARTER.design, width: 1600, height: 600, finish: "mdf-chalk", columns: [{ width: 1, compartments: [{ height: 1, front: "open", back: true }] }] });
    const [issue] = checkDesign(wide);
    expect(issue).toMatchObject({ id: "column-0-width", severity: "blocker" });
    expect(issue?.why).toContain("sags");
    expect(issue?.fix && isBuildable(issue.fix.design)).toBe(true);
  });

  it("only offers fixes that reduce the number of blockers", () => {
    const blockers = (design: Design) => checkDesign(design).filter((issue) => issue.severity === "blocker").length;
    for (const design of walk.slice(0, 800)) {
      for (const { fix } of checkDesign(design)) {
        if (!fix) continue;
        expect(structureProblem(fix.design)).toBeNull();
        expect(blockers(fix.design)).toBeLessThan(blockers(design));
      }
    }
  });

  it("agrees with itself: a front it allows never adds a size blocker", () => {
    for (const design of walk.filter(isBuildable).slice(0, 200)) {
      for (const { ref } of allCompartments(design)) {
        for (const front of ["door", "drawer"] as const) {
          if (frontProblem(design, ref, front)) continue;
          expect(isBuildable(edit.setFront(design, ref, front))).toBe(true);
        }
      }
    }
  });

  it("explains why a drawer does not fit", () => {
    const shallow = edit.setDepth(edit.setFront(STARTERS[2].design, { column: 2, row: 0 }, "open"), 240);
    expect(frontProblem(shallow, { column: 0, row: 0 }, "drawer")).toContain("300 mm deep");
    expect(dimensionRange(DEFAULT_STARTER.design, "depth").min.mm).toBe(300);
  });

  it("ships starting designs that can be ordered", () => {
    for (const { design } of STARTERS) expect(checkDesign(design).filter((issue) => issue.severity === "blocker")).toEqual([]);
  });
});

describe("moving boards", () => {
  it("keeps a buildable design buildable however far a board is pushed", () => {
    for (const design of walk.filter(isBuildable).slice(0, 200)) {
      for (const [column] of design.columns.entries()) {
        for (const size of [0, 500, 5000]) {
          expect(isBuildable(moveBoard(design, { kind: "divider", column }, size).design)).toBe(true);
          expect(isBuildable(moveBoard(design, { kind: "shelf", below: { column, row: 0 } }, size).design)).toBe(true);
        }
      }
    }
  });

  it("stops at a limit and says which one", () => {
    const { design } = DEFAULT_STARTER;
    const move = moveBoard(design, { kind: "shelf", below: { column: 1, row: 0 } }, 900);
    expect(move.design.columns[1]?.compartments[0]?.height).toBe(boardTravel(design, { kind: "shelf", below: { column: 1, row: 0 } })?.range.max.mm);
    expect(move.stoppedBy?.why).toContain("Drawers need at least 120 mm");
  });

  it("takes the space for a typed size from the neighbour only", () => {
    const { design } = DEFAULT_STARTER;
    const before = design.columns.map((column) => column.width);
    const after = resizeColumn(design, 2, (before[2] ?? 0) + 30).design.columns.map((column) => column.width);
    expect(after).toEqual([before[0], (before[1] ?? 0) - 30, (before[2] ?? 0) + 30]);
  });
});

describe("price and cut list", () => {
  it("adds up to the total and never goes down when the unit grows", () => {
    for (const design of walk.slice(0, 300)) {
      const { lines, totalCents } = priceDesign(design);
      expect(lines.reduce((total, line) => total + line.cents, 0)).toBe(totalCents);
      expect(lines.every((line) => Number.isInteger(line.cents))).toBe(true);
      expect(priceDesign(edit.setDepth(design, design.depth + 20)).totalCents).toBeGreaterThanOrEqual(totalCents);
    }
  });

  it("lists every board once, with its length along the grain", () => {
    const { design } = DEFAULT_STARTER;
    const unit = buildUnit(design);
    const rows = cutList(design, unit);
    expect(rows.reduce((total, row) => total + row.quantity, 0)).toBe(unit.parts.length);
    expect(rows.find((row) => row.name === "Upright")).toMatchObject({ quantity: 4, width: 340, thickness: 20 });
    const door = unit.parts.find((part) => part.role === "door");
    expect(door && cutSize(door).length).toBe(door?.size.y);
    expect(cutListCsv(rows).split("\r\n")).toHaveLength(rows.length + 2);
  });

  it("counts fittings from the parts", () => {
    const { design } = STARTERS[1];
    expect(countFittings(design, buildUnit(design))).toMatchObject({ doors: 4, drawers: 2, hinges: 8, knobs: 6, legs: 6, wallStraps: 0 });
  });
});

describe("design code", () => {
  it("survives a round trip", () => {
    for (const design of walk) expect(decodeDesign(encodeDesign(design))).toEqual({ ok: true, design });
  });

  it("still opens links published with version 1", () => {
    // Frozen on purpose: if this fails, links that customers saved have stopped working.
    const saved = "1.1000.800.300.legs.birch-clear.473-303O323w.473-303o323d";
    const decoded = decodeDesign(saved);
    expect(decoded.ok && encodeDesign(decoded.design)).toBe(saved);
  });

  it("fits the largest design inside the length limit", () => {
    const compartment = { height: 1, front: "door", back: true } as const;
    const column = { width: 1, compartments: [compartment, ...Array.from({ length: LIMITS.compartmentsPerColumn - 1 }, () => compartment)] } satisfies Design["columns"][number];
    const largest = fit({ width: 2400, height: 2400, depth: 600, base: "plinth", finish: "walnut-oiled", columns: [column, ...Array.from({ length: LIMITS.columns - 1 }, () => column)] });
    expect(encodeDesign(largest).length).toBeLessThan(MAX_CODE_LENGTH);
  });

  it.each([
    ["", "version"],
    ["2.1000.800.300.legs.birch-clear.473-303O341w", "version"],
    ["constructor.1000", "version"],
    ["1.1000.800.300.legs.gold.473-303o341o.473-303o341o", "finish"],
    ["1.1000.800.300.toString.birch-clear.473-303o341o.473-303o341o", "base"],
    ["1.1000.800.300.legs.birch-clear", "missing"],
    ["1.1000.800.300.legs.birch-clear.473-303x341o", "missing"],
    ["1.1000.800.abc.legs.birch-clear.473-303o341o.473-303o341o", "depth"],
    ["1.9000.800.300.legs.birch-clear.473-303o341o.473-303o341o", "width"],
    ["1.1000.800.300.legs.birch-clear.474-303o341o.473-303o341o", "columns do not add up"],
    ["1.1000.800.300.legs.birch-clear.473-304o341o.473-303o341o", "shelves do not add up"],
    ["1".repeat(5000), "longer"],
  ])("rejects %j and says why", (code, reason) => {
    const decoded = decodeDesign(code);
    expect(decoded.ok).toBe(false);
    expect(!decoded.ok && decoded.reason).toContain(reason);
  });
});

describe("history", () => {
  it("undoes, redoes and drops the redo branch on a new step", () => {
    const two = record(record(startHistory("a"), "b"), "c");
    expect(undo(two).present).toBe("b");
    expect(redo(undo(two)).present).toBe("c");
    expect(redo(record(undo(two), "d")).present).toBe("d");
    expect(undo(startHistory("a")).present).toBe("a");
  });
});
