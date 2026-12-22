import { DEFAULT_STARTER } from "@/domain/starters";
import { Configurator } from "@/features/configurator/Configurator";
import { SpanChart } from "@/features/configurator/SpanChart";
import { SiteFooter } from "@/ui/SiteFooter";

export default function Page() {
  return (
    <>
      <Configurator initial={DEFAULT_STARTER.design} />
      <SpanChart />
      <SiteFooter />
    </>
  );
}
