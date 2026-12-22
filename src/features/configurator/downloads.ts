import type { Design } from "@/domain/design";

/** Hands a file to the browser's downloads. */
export function saveFile(content: Blob | string, name: string, type = "text/csv;charset=utf-8"): void {
  const url = URL.createObjectURL(typeof content === "string" ? new Blob([content], { type }) : content);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Safari starts the download after this task, so the address has to live a little longer.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function fileName(design: Design, what: string): string {
  return `shelfwright-${design.width}x${design.height}x${design.depth}-${what}`;
}
