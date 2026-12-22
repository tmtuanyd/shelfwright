import { FINISHES, RATES } from "./catalog";
import { countFittings } from "./cut-list";
import { materialOf, type Design } from "./design";
import { areaM2, buildUnit, type Part, type Unit } from "./parts";

export type PriceLine = {
  id: "boards" | "fronts" | "backs" | "finish" | "fittings" | "workshop";
  label: string;
  detail: string;
  cents: number;
};

export type Price = { lines: PriceLine[]; totalCents: number };

export function priceDesign(design: Design): Price {
  return priceUnit(design, buildUnit(design));
}

/** For callers that already hold the unit. The total is always the sum of the lines shown. */
export function priceUnit(design: Design, unit: Unit): Price {
  const material = materialOf(design);
  const finish = FINISHES[design.finish];
  const count = countFittings(design, unit);
  const withWaste = 1 + RATES.waste;

  const isFront = (part: Part) => part.role === "door" || part.role === "drawer-front";
  const carcass = totalArea(unit.parts.filter((part) => part.stock === "main" && !isFront(part)));
  const fronts = totalArea(unit.parts.filter(isFront));
  const drawerBoxes = totalArea(unit.parts.filter((part) => part.stock === "drawer-box"));
  const backs = totalArea(unit.parts.filter((part) => part.stock === "back"));
  const finished = 2 * (carcass + fronts + backs);

  const workshopParts = unit.parts.length;
  const fittingsCents =
    count.joints * RATES.joint + count.legs * RATES.leg + count.feltPads * RATES.feltPad + count.wallStraps * RATES.wallStrap;
  const frontsCents =
    fronts * withWaste * material.centsPerM2 +
    drawerBoxes * withWaste * RATES.drawerBoxCentsPerM2 +
    count.hinges * RATES.hinge +
    count.drawers * (RATES.runnerPair + RATES.workshopPerDrawer) +
    count.doors * RATES.workshopPerDoor +
    count.knobs * RATES.knob;

  const lines: PriceLine[] = [
    {
      id: "boards",
      label: material.name,
      detail: `${squareMetres(carcass)} of ${material.thickness} mm board, plus ${RATES.waste * 100}% offcuts`,
      cents: carcass * withWaste * material.centsPerM2,
    },
    { id: "fronts", label: "Doors and drawers", detail: frontsDetail(count.doors, count.drawers), cents: frontsCents },
    { id: "backs", label: "Back panels", detail: squareMetres(backs), cents: backs * withWaste * RATES.backCentsPerM2 },
    { id: "finish", label: `${finish.name} finish`, detail: `${squareMetres(finished)}, both sides of every board`, cents: finished * finish.centsPerM2 },
    { id: "fittings", label: "Joints and base", detail: "Dowels, feet or legs, and a wall strap when needed", cents: fittingsCents },
    {
      id: "workshop",
      label: "Workshop time",
      detail: `Set-up, then cutting and edging ${workshopParts} boards`,
      cents: RATES.workshopSetup + workshopParts * RATES.workshopPerPart,
    },
  ];
  const rounded = lines.map((line) => ({ ...line, cents: Math.round(line.cents) })).filter((line) => line.cents > 0);
  return { lines: rounded, totalCents: rounded.reduce((total, line) => total + line.cents, 0) };
}

function totalArea(parts: Part[]): number {
  return parts.reduce((total, part) => total + areaM2(part), 0);
}

function squareMetres(area: number): string {
  return `${area.toFixed(2)} m²`;
}

function frontsDetail(doors: number, drawers: number): string {
  const count = (amount: number, noun: string) => (amount === 0 ? [] : [`${amount} ${noun}${amount === 1 ? "" : "s"}`]);
  return `${[...count(doors, "door"), ...count(drawers, "drawer")].join(" and ")}, with hinges, runners and knobs`;
}
