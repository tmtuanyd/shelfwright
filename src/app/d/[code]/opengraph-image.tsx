import { ImageResponse } from "next/og";
import { decodeDesign } from "@/domain/code";
import { materialText, sizeText } from "@/domain/describe";
import { DEFAULT_STARTER } from "@/domain/starters";
import { Elevation } from "@/ui/Elevation";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Front view of the shared shelving design";

/** The picture chat apps show for a shared link: the design itself, drawn from its code. */
export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const decoded = decodeDesign(decodeURIComponent((await params).code));
  const design = decoded.ok ? decoded.design : DEFAULT_STARTER.design;
  const scale = Math.min(620 / design.width, 500 / design.height);
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#d9d7dd", color: "#231f29", padding: 64, alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 400 }}>
          <div style={{ fontSize: 40, fontWeight: 700 }}>Shelfwright</div>
          <div style={{ fontSize: 34, marginTop: 28 }}>{sizeText(design)}</div>
          <div style={{ fontSize: 28, marginTop: 8, color: "#57515f" }}>{materialText(design)}</div>
        </div>
        <div style={{ display: "flex", width: design.width * scale, height: design.height * scale }}>{Elevation({ design, size: { width: design.width * scale, height: design.height * scale } })}</div>
      </div>
    ),
    size,
  );
}
