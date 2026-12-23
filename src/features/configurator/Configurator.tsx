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
import { Dock } from "./Dock";
import { Inspector } from "./Inspector";
import { Issues } from "./Issues";
import { MadeOf } from "./MadeOf";
import { Stage } from "./Stage";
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
        <div className="xl:grid xl:h-[calc(100svh-4rem)] xl:min-h-[44rem] xl:grid-cols-[15.5rem_minmax(0,1fr)_22rem]">
          {/* The canvas reaches under both side columns, so they have to sit above it to take clicks. */}
          <div className="px-4 xl:relative xl:z-40 xl:flex xl:flex-col xl:justify-between xl:pt-6 xl:pb-5 xl:pl-6 xl:pr-0">
            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] xl:text-3xl">Shelving, cut to the millimetre</h1>
              <p className="mt-2 max-w-[36ch] text-ink-soft xl:mt-4">Drag the uprights and shelves, or start from one of these.</p>
            </div>
            <div className="hidden xl:block">
              <Starters />
            </div>
          </div>
          <div className="contents xl:relative xl:flex xl:min-h-0 xl:flex-col">
            {/* On a phone the shelving stays in view while the controls scroll past below it. */}
            <div className="sticky top-0 z-30 mt-2 h-[44svh] min-h-72 bg-wall xl:relative xl:mt-0 xl:h-auto xl:flex-1 xl:bg-transparent">
              <Notice />
              <Stage />
            </div>
            {/* The dock keeps its height, so choosing a compartment never moves the shelving. */}
            <div className="relative mt-2 px-4 xl:z-30 xl:mt-0 xl:h-32 xl:px-6">
              <div className="xl:absolute xl:inset-x-6 xl:bottom-4">
                <Dock />
              </div>
            </div>
          </div>
          <div className="mt-4 px-2 xl:hidden">
            <Starters />
          </div>
          <div className="mt-10 px-4 xl:relative xl:z-40 xl:mt-0 xl:flex xl:min-h-0 xl:flex-col xl:px-0">
            <div className="xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:px-6 xl:pt-6 xl:pb-8 xl:[scrollbar-width:thin]">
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
    <div role="status" className="pointer-events-none absolute inset-x-4 top-2 z-30 flex justify-center xl:top-3">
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
    <div className="mt-10 grid gap-4 xl:mt-0 xl:border-t xl:border-line xl:px-6 xl:pt-4 xl:pb-5">
      {/* Below the shelving, which stays at the top of a phone screen. */}
      <div id="problems" className="scroll-mt-[calc(max(44svh,18rem)+1rem)]">
        <Issues issues={issues} />
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-line bg-wall px-4 py-3 xl:static xl:grid xl:border-0 xl:bg-transparent xl:p-0">
        <div className="mr-auto flex flex-col xl:mr-0 xl:flex-row xl:items-baseline xl:justify-between">
          <output className="figures text-xl font-semibold xl:text-2xl" aria-label="Price">
            {formatMoney(price.totalCents)}
          </output>
          {/* On a phone the reason for a disabled button is further down the page. */}
          {isBlocked && (
            <a href="#problems" className="text-xs font-semibold text-alert underline underline-offset-4 xl:hidden">
              See what is wrong
            </a>
          )}
          <a href="#made-of" className={`text-xs text-ink-soft underline underline-offset-4 hover:text-ink xl:text-sm ${isBlocked ? "max-xl:hidden" : ""}`}>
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
