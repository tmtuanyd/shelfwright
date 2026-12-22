"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/features/cart/store";
import { LIMITS } from "@/domain/catalog";
import { encodeDesign } from "@/domain/code";
import type { Design } from "@/domain/design";
import { priceDesign } from "@/domain/price";
import { checkDesign, type Issue } from "@/domain/rules";
import { primaryButton } from "@/ui/buttons";
import { formatMoney } from "@/ui/format";
import { CheckIcon, LinkIcon } from "@/ui/icons";
import { SiteHeader } from "@/ui/SiteHeader";
import { CompartmentBar } from "./CompartmentBar";
import { Inspector } from "./Inspector";
import { Issues } from "./Issues";
import { MadeOf } from "./MadeOf";
import { Stage, StageTools } from "./Stage";
import { Starters } from "./Starters";
import { ConfiguratorProvider, useConfigurator, useDesign } from "./store";
import { useAddressSync, useUndoKeys } from "./use-page-sync";

export function Configurator({ initial }: { initial: Design }) {
  return (
    <ConfiguratorProvider initial={initial}>
      <Page />
    </ConfiguratorProvider>
  );
}

function Page() {
  useAddressSync();
  useUndoKeys();
  const design = useDesign();
  const issues = useMemo(() => checkDesign(design), [design]);
  return (
    <>
      <SiteHeader nameStretch={stretchFor(design.width)}>
        <ShareButton />
      </SiteHeader>
      <main>
        <div className="lg:grid lg:h-[calc(100svh-4rem)] lg:min-h-[44rem] lg:grid-cols-[15.5rem_minmax(0,1fr)_22rem]">
          <div className="px-4 lg:flex lg:flex-col lg:justify-between lg:pt-6 lg:pb-5 lg:pl-6 lg:pr-0">
            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] lg:text-3xl">Shelving, cut to the millimetre</h1>
              <p className="mt-2 max-w-[36ch] text-ink-soft lg:mt-4">Drag the uprights and shelves, or start from one of these.</p>
            </div>
            <div className="hidden lg:block">
              <Starters />
            </div>
          </div>
          <div className="relative lg:flex lg:min-h-0 lg:flex-col">
            <div className="relative h-[54svh] min-h-80 lg:h-auto lg:flex-1">
              <Notice />
              <Stage />
            </div>
            <div className="relative z-30 px-4 lg:px-6 lg:pb-4">
              <CompartmentBar />
              <div className="mt-1 flex justify-center">
                <StageTools />
              </div>
            </div>
          </div>
          <div className="mt-4 px-2 lg:hidden">
            <Starters />
          </div>
          <div className="mt-10 px-4 lg:mt-0 lg:flex lg:min-h-0 lg:flex-col lg:px-0">
            <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-6 lg:pt-6 lg:pb-8 lg:[scrollbar-width:thin]">
              <Inspector issues={issues} />
            </div>
            <Purchase design={design} issues={issues} />
          </div>
        </div>
        <MadeOf />
      </main>
    </>
  );
}

/** The name is set as wide as the unit: 62% at the narrowest, 125% at the widest. */
function stretchFor(width: number): number {
  const { min, max } = LIMITS.width;
  return Math.round(62 + ((width - min) / (max - min)) * 63);
}

/** Says why something stopped moving. Always in the page, so screen readers announce it. */
function Notice() {
  const notice = useConfigurator((state) => state.notice);
  return (
    <div role="status" className="pointer-events-none absolute inset-x-4 top-2 z-30 flex justify-center lg:top-14">
      {notice && <p className="max-w-md rounded-lg bg-mark px-3.5 py-2 text-center text-sm font-medium text-on-mark">{notice}</p>}
    </div>
  );
}

function Purchase({ design, issues }: { design: Design; issues: Issue[] }) {
  const price = useMemo(() => priceDesign(design), [design]);
  const add = useCart((cart) => cart.add);
  const code = encodeDesign(design);
  /** The last design put in the cart, so the button confirms until the design changes. */
  const [result, setResult] = useState<{ code: string; wasAdded: boolean } | null>(null);
  const current = result?.code === code ? result : null;
  const isBlocked = issues.some((issue) => issue.severity === "blocker");

  return (
    <div className="mt-10 grid gap-4 lg:mt-0 lg:border-t lg:border-line lg:px-6 lg:pt-4 lg:pb-5">
      <Issues issues={issues} />
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-line bg-wall px-4 py-3 lg:static lg:grid lg:border-0 lg:bg-transparent lg:p-0">
        <div className="mr-auto flex flex-col lg:mr-0 lg:flex-row lg:items-baseline lg:justify-between">
          <output className="figures text-xl font-semibold lg:text-2xl" aria-label="Price">
            {formatMoney(price.totalCents)}
          </output>
          <a href="#made-of" className="text-xs text-ink-soft underline underline-offset-4 hover:text-ink lg:text-sm">
            See the breakdown
          </a>
        </div>
        {current?.wasAdded ? (
          <Link href="/cart" className={primaryButton}>
            <CheckIcon /> Added. Go to cart
          </Link>
        ) : (
          <button type="button" className={primaryButton} disabled={isBlocked} onClick={() => setResult({ code, wasAdded: add(code) })}>
            {isBlocked ? "Fix the design first" : "Add to cart"}
          </button>
        )}
      </div>
      <p role="status" className="text-sm text-alert empty:hidden">
        {current && !current.wasAdded && "The cart is full. Remove something from it first."}
      </p>
    </div>
  );
}

function ShareButton() {
  const code = encodeDesign(useConfigurator((state) => state.history.present));
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2400);
    return () => clearTimeout(timer);
  }, [state]);
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/d/${code}`);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <button type="button" onClick={share} className="pressable flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-ink/10">
      <LinkIcon />
      <span role="status" className="max-sm:sr-only">
        {{ idle: "Copy link", copied: "Link copied", failed: "Copy the address bar" }[state]}
      </span>
    </button>
  );
}
