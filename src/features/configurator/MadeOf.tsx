"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { cutList, cutListCsv, hardwareCsv, hardwareList, weightKg } from "@/domain/cut-list";
import type { Design } from "@/domain/design";
import { buildUnit } from "@/domain/parts";
import { priceUnit } from "@/domain/price";
import { QuietButton, Segmented } from "@/ui/buttons";
import { formatMoney, formatNumber } from "@/ui/format";
import { DownloadIcon } from "@/ui/icons";
import { fileName, saveFile } from "./downloads";
import { useDesign } from "./store";

type List = "boards" | "fittings";

/** The price and the cut list, both read from the same parts as the 3D view. */
export function MadeOf() {
  // Below the fold, so it may lag behind while a board is being dragged.
  const design = useDeferredValue(useDesign());
  const unit = useMemo(() => buildUnit(design), [design]);
  const [list, setList] = useState<List>("boards");
  const boards = cutList(design, unit);
  const hardware = hardwareList(design, unit);

  return (
    <section id="made-of" className="grid scroll-mt-6 gap-x-20 gap-y-14 px-4 pt-20 sm:px-6 lg:grid-cols-[5fr_7fr] lg:pt-28">
      <div>
        <h2 className="text-2xl font-semibold tracking-[-0.02em]">What the price is made of</h2>
        <p className="mt-3 max-w-[46ch] text-ink-soft">
          Calculated from the boards on the right. The server works it out again when you order, so the page cannot get it wrong for you.
        </p>
        <PriceTable design={design} />
        <p className="mt-4 text-xs text-ink-soft">
          Invented prices for a demo shop. The boards weigh about <span className="figures">{formatNumber(weightKg(design, unit))}</span> kg.
        </p>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">What gets cut</h2>
          <div className="w-52">
            <Segmented<List>
              name="list"
              legend="List"
              value={list}
              choices={[
                { value: "boards", label: "Boards" },
                { value: "fittings", label: "Fittings" },
              ]}
              onChange={setList}
            />
          </div>
        </div>
        <div className="mt-6 overflow-x-auto" tabIndex={0} role="region" aria-label={list === "boards" ? "Cut list" : "Fittings list"}>
          {list === "boards" ? (
            <table className="w-full min-w-[34rem] text-left">
              <thead className="text-xs text-ink-soft">
                <tr className="border-b border-line-strong [&>th]:pb-2 [&>th]:font-medium">
                  <th scope="col">Part</th>
                  <th scope="col" className="text-right">Pieces</th>
                  <th scope="col" className="text-right">Length</th>
                  <th scope="col" className="text-right">Width</th>
                  <th scope="col" className="text-right">Thick</th>
                  <th scope="col" className="pl-8">Board</th>
                </tr>
              </thead>
              <tbody className="figures">
                {boards.map((row) => (
                  <tr key={`${row.name}-${row.length}-${row.width}-${row.material}`} className="border-b border-line [&>td]:py-2">
                    <td className="font-medium">{row.name}</td>
                    <td className="text-right">{row.quantity}</td>
                    <td className="text-right">{row.length}</td>
                    <td className="text-right">{row.width}</td>
                    <td className="text-right">{row.thickness}</td>
                    <td className="pl-8 text-ink-soft">{row.material}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left">
              <thead className="text-xs text-ink-soft">
                <tr className="border-b border-line-strong [&>th]:pb-2 [&>th]:font-medium">
                  <th scope="col">Fitting</th>
                  <th scope="col" className="text-right">Pieces</th>
                  <th scope="col" className="pl-8">Used for</th>
                </tr>
              </thead>
              <tbody className="figures">
                {hardware.map((row) => (
                  <tr key={row.name} className="border-b border-line [&>td]:py-2">
                    <td className="font-medium">{row.name}</td>
                    <td className="text-right">{row.quantity}</td>
                    <td className="pl-8 text-ink-soft">{row.use}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <p className="mt-3 text-xs text-ink-soft">Millimetres. Length always runs along the grain.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <QuietButton onClick={() => saveFile(cutListCsv(boards), fileName(design, "cut-list.csv"))}>
            <DownloadIcon /> Cut list, CSV
          </QuietButton>
          <QuietButton onClick={() => saveFile(hardwareCsv(hardware), fileName(design, "fittings.csv"))}>
            <DownloadIcon /> Fittings, CSV
          </QuietButton>
          <ModelDownload design={design} />
        </div>
      </div>
    </section>
  );
}

function PriceTable({ design }: { design: Design }) {
  const price = priceUnit(design, buildUnit(design));
  return (
    <table className="mt-6 w-full text-left">
      <caption className="sr-only">Price by part</caption>
      <tbody>
        {price.lines.map((line) => (
          <tr key={line.id} className="border-b border-line align-baseline">
            <th scope="row" className="py-2.5 pr-4 font-medium">
              {line.label}
              <span className="block text-xs font-normal text-ink-soft">{line.detail}</span>
            </th>
            <td className="figures py-2.5 text-right">{formatMoney(line.cents)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="align-baseline text-lg font-semibold">
          <th scope="row" className="pt-3">
            Total
          </th>
          <td className="figures pt-3 text-right">{formatMoney(price.totalCents)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function ModelDownload({ design }: { design: Design }) {
  const [state, setState] = useState<"idle" | "working" | "failed">("idle");
  const download = async () => {
    setState("working");
    try {
      const { exportGlb } = await import("@/features/scene/export-glb");
      saveFile(await exportGlb(design), fileName(design, "model.glb"));
      setState("idle");
    } catch (error) {
      console.error("GLB export failed", error);
      setState("failed");
    }
  };
  return (
    <>
      <QuietButton onClick={download} disabled={state === "working"}>
        <DownloadIcon /> {state === "working" ? "Building the model…" : "3D model, GLB"}
      </QuietButton>
      <p role="status" className="w-full text-sm text-alert empty:hidden">
        {state === "failed" && "The model could not be built. Reload the page and try again."}
      </p>
    </>
  );
}
