import type { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";

/** A page that says one thing and offers a way on. */
export function MessagePage({ title, children, action }: { title: string; children: ReactNode; action: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="px-4 pt-[14vh] sm:px-6 lg:pl-[24vw]">
        <h1 className="max-w-[20ch] text-3xl font-semibold tracking-[-0.025em]">{title}</h1>
        <div className="mt-5 max-w-[52ch] text-base text-ink-soft">{children}</div>
        <div className="mt-8 flex flex-wrap gap-3">{action}</div>
      </main>
    </>
  );
}
