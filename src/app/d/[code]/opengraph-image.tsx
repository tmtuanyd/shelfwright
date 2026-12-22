import { decodeDesign } from "@/domain/code";
import { materialText, sizeText } from "@/domain/describe";
import { DEFAULT_STARTER } from "@/domain/starters";
import { previewImage, previewSize } from "@/ui/preview-image";

export const size = previewSize;
export const contentType = "image/png";
export const alt = "Front view of the shared shelving design";

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const decoded = decodeDesign(decodeURIComponent((await params).code));
  const design = decoded.ok ? decoded.design : DEFAULT_STARTER.design;
  return previewImage(design, sizeText(design), materialText(design));
}
