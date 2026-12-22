import { fit, isNonEmpty, type Column, type Design, type Front } from "./design";

export type Starter = { id: string; name: string; use: string; design: Design };

/**
 * Column shorthand for this file: relative width, then compartments from the bottom up as
 * relative height and front. `fit` turns the proportions into millimetres.
 */
function column(width: number, ...rows: [height: number, front?: Front, back?: "back"][]): Column {
  const compartments = rows.map(([height, front = "open", back]) => ({ height, front, back: back === "back" }));
  if (!isNonEmpty(compartments)) throw new Error("A column needs a compartment");
  return { width, compartments };
}

const library: Starter = {
  id: "library",
  name: "Reading wall",
  use: "Books above, everything else below",
  design: fit({
    width: 2100,
    height: 1980,
    depth: 340,
    base: "plinth",
    finish: "oak-natural",
    columns: [
      column(40, [40, "door", "back"], [34], [26, "open", "back"], [34], [30]),
      column(62, [20, "drawer"], [20, "drawer"], [48, "open", "back"], [30], [34]),
      column(46, [40, "door", "back"], [26], [40, "open", "back"], [26], [30]),
    ],
  }),
};

const sideboard: Starter = {
  id: "sideboard",
  name: "Low sideboard",
  use: "Under a window or a screen",
  design: fit({
    width: 1800,
    height: 720,
    depth: 420,
    base: "legs",
    finish: "walnut-oiled",
    columns: [
      column(60, [60, "door", "back"]),
      column(50, [22, "drawer"], [22, "drawer"], [16, "open", "back"]),
      column(60, [60, "door", "back"]),
    ],
  }),
};

const records: Starter = {
  id: "records",
  name: "Record store",
  use: "Every opening takes a 12-inch sleeve",
  design: fit({
    width: 1480,
    height: 1330,
    depth: 360,
    base: "plinth",
    finish: "birch-clear",
    columns: [
      column(34, [34, "open", "back"], [34], [34, "open", "back"]),
      column(34, [34, "open", "back"], [34, "open", "back"], [34]),
      column(34, [34, "drawer"], [34, "open", "back"], [34]),
      column(34, [34, "open", "back"], [34], [34, "open", "back"]),
    ],
  }),
};

const hallway: Starter = {
  id: "hallway",
  name: "Hallway bench",
  use: "Shoes below, a seat on top",
  design: fit({
    width: 1200,
    height: 450,
    depth: 380,
    base: "floor",
    finish: "mdf-sage",
    columns: [column(40, [34]), column(34, [17], [17, "drawer"]), column(40, [34])],
  }),
};

const tower: Starter = {
  id: "tower",
  name: "Narrow tower",
  use: "For the corner nothing else fits",
  design: fit({
    width: 520,
    height: 2080,
    depth: 320,
    base: "plinth",
    finish: "oak-black",
    columns: [column(1, [46, "door", "back"], [22, "drawer"], [36], [30, "open", "back"], [30], [26])],
  }),
};

const playroom: Starter = {
  id: "playroom",
  name: "Playroom",
  use: "Low, wide and hard to tip",
  design: fit({
    width: 1720,
    height: 890,
    depth: 400,
    base: "floor",
    finish: "mdf-ochre",
    columns: [
      column(30, [38], [38, "open", "back"]),
      column(44, [22, "drawer"], [22, "drawer"], [32, "open", "back"]),
      column(44, [38, "door", "back"], [38]),
    ],
  }),
};

export const STARTERS = [library, sideboard, records, hallway, tower, playroom] as const;
export const DEFAULT_STARTER = library;
