import { MATERIALS, FINISHES, type FinishId, type MaterialId } from "@/domain/catalog";
import { longestSpan } from "@/domain/rules";
import { formatNumber } from "@/ui/format";

const SAMPLE: Record<MaterialId, FinishId> = { oak: "oak-natural", walnut: "walnut-oiled", birch: "birch-clear", mdf: "mdf-sage" };
const LONGEST = Math.max(...Object.values(MATERIALS).map(longestSpan));

/** Why some designs are refused: how far each board carries books before it visibly bends. */
export function SpanChart() {
  const ids = (Object.keys(MATERIALS) as MaterialId[]).sort((a, b) => longestSpan(MATERIALS[b]) - longestSpan(MATERIALS[a]));
  return (
    <section className="mt-24 px-4 sm:px-6 lg:mt-32">
      <h2 className="max-w-[18ch] text-2xl font-semibold tracking-[-0.02em]">How far a shelf can reach</h2>
      <p className="mt-3 max-w-[60ch] text-ink-soft">
        Every board bends under books. These are the longest shelves we would build in each material, worked out from its stiffness and
        thickness for 100 kg on every square metre. The designer uses the same numbers.
      </p>
      <dl className="mt-10 grid gap-7">
        {ids.map((id) => {
          const material = MATERIALS[id];
          const span = longestSpan(material);
          return (
            <div key={id} className="grid items-end gap-x-6 gap-y-1 sm:grid-cols-[9rem_1fr]">
              <dt className="font-medium">
                {material.name}
                <span className="figures ml-2 text-xs font-normal text-ink-soft sm:ml-0 sm:block">{material.thickness} mm thick</span>
              </dt>
              <dd className="flex items-center gap-3">
                <svg viewBox="0 0 1000 36" preserveAspectRatio="none" className="h-9" style={{ width: `${(span / LONGEST) * 82}%` }} aria-hidden>
                  <path d="M0 4 Q500 22 1000 4 V15 Q500 33 0 15 Z" fill={FINISHES[SAMPLE[id]].colour} />
                </svg>
                <span className="figures shrink-0 text-lg font-semibold">{formatNumber(span)} mm</span>
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-6 text-xs text-ink-soft">The bend is drawn larger than life. A simple beam formula, not an engineer&rsquo;s certificate.</p>
    </section>
  );
}
