import Link from "next/link";
import type { ReactNode } from "react";
import { decodeDesign } from "@/domain/code";
import { materialText, sizeText } from "@/domain/describe";
import { Elevation } from "@/ui/Elevation";

/** One design in the cart or an order: its drawing, its size, and whatever the page adds. */
export function DesignLine({ code, linkLabel, children, aside }: { code: string; linkLabel: string; children?: ReactNode; aside?: ReactNode }) {
  const decoded = decodeDesign(code);
  return (
    <li className="grid grid-cols-[5.5rem_1fr] gap-x-5 gap-y-3 border-b border-line py-6 sm:grid-cols-[9rem_1fr_auto] sm:gap-x-8">
      <div className="grid h-22 place-items-center sm:h-32">{decoded.ok && <Elevation design={decoded.design} className="max-h-full max-w-full" />}</div>
      <div className="min-w-0">
        <p className="figures text-lg font-semibold">{decoded.ok ? sizeText(decoded.design) : "Unreadable design"}</p>
        {decoded.ok && (
          <>
            <p className="text-ink-soft">{materialText(decoded.design)}</p>
            <Link href={`/d/${code}`} className="mt-1 inline-block py-1 font-medium underline underline-offset-4 hover:decoration-mark hover:decoration-2">
              {linkLabel}
            </Link>
          </>
        )}
        {children}
      </div>
      <div className="col-start-2 sm:col-start-3 sm:text-right">{aside}</div>
    </li>
  );
}
