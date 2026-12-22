import { ImageResponse } from "next/og";
import type { Design } from "@/domain/design";
import { Elevation } from "./Elevation";

export const previewSize = { width: 1200, height: 630 };

/** The picture chat apps show for a link: the front view of a design beside two lines of text. */
export function previewImage(design: Design, title: string, note: string): ImageResponse {
  const scale = Math.min(620 / design.width, 500 / design.height);
  const drawn = { width: design.width * scale, height: design.height * scale };
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#d9d7dd", color: "#231f29", padding: 64, alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 400 }}>
          <div style={{ fontSize: 40, fontWeight: 700 }}>Shelfwright</div>
          <div style={{ fontSize: 34, marginTop: 28 }}>{title}</div>
          <div style={{ fontSize: 28, marginTop: 8, color: "#57515f" }}>{note}</div>
        </div>
        <div style={{ display: "flex", ...drawn }}>{Elevation({ design, size: drawn })}</div>
      </div>
    ),
    previewSize,
  );
}
