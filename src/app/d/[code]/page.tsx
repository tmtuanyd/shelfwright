import type { Metadata } from "next";
import { decodeDesign } from "@/domain/code";
import { shareDescription, sizeText } from "@/domain/describe";
import { Configurator } from "@/features/configurator/Configurator";
import { SpanChart } from "@/features/configurator/SpanChart";
import { BrokenLink } from "@/ui/BrokenLink";
import { SiteFooter } from "@/ui/SiteFooter";

type Props = PageProps<"/d/[code]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const decoded = decodeDesign(decodeURIComponent((await params).code));
  // Every variation is a page. Only the front page belongs in search results.
  const robots = { index: false };
  if (!decoded.ok) return { title: "This link does not hold a design", robots };
  return { title: sizeText(decoded.design), description: shareDescription(decoded.design), robots };
}

export default async function SharedDesignPage({ params }: Props) {
  const decoded = decodeDesign(decodeURIComponent((await params).code));
  if (!decoded.ok) return <BrokenLink reason={decoded.reason} />;
  return (
    <>
      <Configurator initial={decoded.design} />
      <SpanChart />
      <SiteFooter />
    </>
  );
}
