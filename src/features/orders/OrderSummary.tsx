import type { Order } from "@/contracts/api";
import { formatMoney } from "@/ui/format";
import { DesignLine } from "./DesignLine";

export function OrderSummary({ order }: { order: Order }) {
  return (
    <>
      <ul className="border-t border-line">
        {order.lines.map((line, index) => (
          <DesignLine
            key={index}
            code={line.design}
            linkLabel="See it in 3D"
            aside={
              <>
                <p className="figures text-lg font-semibold">{formatMoney(line.unitCents * line.quantity)}</p>
                <p className="figures text-sm text-ink-soft">
                  {line.quantity} {line.quantity === 1 ? "piece" : "pieces"}
                </p>
              </>
            }
          />
        ))}
      </ul>
      <p className="flex items-baseline justify-between py-5 text-lg font-semibold">
        Total <span className="figures text-2xl">{formatMoney(order.totalCents)}</span>
      </p>
    </>
  );
}
