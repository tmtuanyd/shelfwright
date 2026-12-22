import { DEFAULT_STARTER } from "@/domain/starters";
import { previewImage, previewSize } from "@/ui/preview-image";

export const size = previewSize;
export const contentType = "image/png";
export const alt = "Front view of a made-to-measure shelving unit";

export default function Image() {
  return previewImage(DEFAULT_STARTER.design, "Shelving made to your measurements", "Design it in 3D, see the price");
}
