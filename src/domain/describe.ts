import { FINISHES } from "./catalog";
import { materialOf, type Design } from "./design";

export function sizeText({ width, height, depth }: Design): string {
  return `${width} × ${height} × ${depth} mm`;
}

export function materialText(design: Design): string {
  return `${materialOf(design).name}, ${FINISHES[design.finish].name.toLowerCase()}`;
}

/** One sentence for link previews and for people who cannot see the picture. */
export function shareDescription(design: Design): string {
  const columns = design.columns.length;
  return `Shelving unit in ${materialText(design).toLowerCase()}, ${sizeText(design)}, with ${columns} ${columns === 1 ? "column" : "columns"}.`;
}
