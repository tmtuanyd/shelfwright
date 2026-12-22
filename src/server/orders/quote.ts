import type { CartItem, Quote, QuoteLine } from "@/contracts/api";
import { CURRENCY, PRICE_LIST_VERSION } from "@/domain/catalog";
import { decodeDesign } from "@/domain/code";
import { priceDesign } from "@/domain/price";
import { checkDesign } from "@/domain/rules";

/** Prices a cart from the designs alone. No price is ever read from the request. */
export function quote(items: CartItem[]): Quote {
  const lines = items.map(quoteLine);
  return {
    currency: CURRENCY,
    priceList: PRICE_LIST_VERSION,
    lines,
    totalCents: lines.reduce((total, line) => total + (line.status === "ready" ? line.lineCents : 0), 0),
    canOrder: lines.length > 0 && lines.every((line) => line.status === "ready"),
  };
}

function quoteLine({ design: code, quantity }: CartItem): QuoteLine {
  const decoded = decodeDesign(code);
  if (!decoded.ok) return { status: "unreadable", design: code, quantity, reason: decoded.reason };
  const blockers = checkDesign(decoded.design).filter((issue) => issue.severity === "blocker");
  if (blockers.length > 0) return { status: "blocked", design: code, quantity, reasons: blockers.map((issue) => `${issue.title}. ${issue.why}`) };
  const { lines, totalCents } = priceDesign(decoded.design);
  return { status: "ready", design: code, quantity, unitCents: totalCents, lineCents: totalCents * quantity, breakdown: lines };
}
