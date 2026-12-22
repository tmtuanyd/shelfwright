"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useCart, useCartSync } from "@/features/cart/store";
import { IconButton } from "./buttons";
import { MoonIcon, SunIcon } from "./icons";
import { setTheme, useTheme } from "./theme";

type SiteHeaderProps = {
  /** Width of the letters in the name, in percent. The designer ties it to the unit's width. */
  nameStretch?: number;
  children?: ReactNode;
};

export function SiteHeader({ nameStretch = 112, children }: SiteHeaderProps) {
  useCartSync();
  const theme = useTheme();
  const count = useCart((cart) => cart.items.reduce((total, item) => total + item.quantity, 0));
  return (
    <header className="flex h-16 items-center gap-1 px-4 sm:px-6">
      <Link href="/" className="mr-auto rounded-md text-xl font-semibold tracking-[-0.02em]">
        <span style={{ fontStretch: `${nameStretch}%`, transition: "font-stretch 220ms var(--ease)" }}>Shelfwright</span>
      </Link>
      {children}
      <IconButton label={theme === "day" ? "Switch to evening light" : "Switch to daylight"} onClick={() => setTheme(theme === "day" ? "evening" : "day")}>
        {theme === "day" ? <MoonIcon /> : <SunIcon />}
      </IconButton>
      <Link href="/cart" className="pressable flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-ink/10">
        Cart
        {count > 0 && (
          <span className="figures grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1.5 text-xs font-semibold text-wall">
            {count}
            <span className="sr-only"> items</span>
          </span>
        )}
      </Link>
    </header>
  );
}
