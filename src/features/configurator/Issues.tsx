"use client";

import type { Issue } from "@/domain/rules";
import { useConfigurator } from "./store";

/** Problems first, each with its reason and, when one exists, a button that solves it. */
export function Issues({ issues }: { issues: Issue[] }) {
  const { apply, select } = useConfigurator((state) => state);
  const blockers = issues.filter((issue) => issue.severity === "blocker");
  const [advice] = issues;
  if (blockers.length === 0) return advice ? <p className="text-xs text-ink-soft">{advice.why}</p> : null;

  const shown = blockers.slice(0, 2);
  const hidden = blockers.length - shown.length;
  return (
    <div aria-live="polite" className="grid gap-3">
      {shown.map(({ id, title, why, where, fix }) => (
        <div key={id} className="border-l-[3px] border-alert pl-3">
          <p className="font-semibold text-alert">{title}</p>
          <p className="text-xs text-ink-soft">{why}</p>
          <div className="flex gap-4">
            {fix && (
              <button type="button" className="min-h-8 text-sm font-semibold underline decoration-2 underline-offset-4 hover:decoration-mark" onClick={() => apply(() => fix.design)}>
                {fix.label}
              </button>
            )}
            {where && !fix && (
              <button type="button" className="min-h-8 text-sm font-semibold underline decoration-2 underline-offset-4 hover:decoration-mark" onClick={() => select(where)}>
                Show it
              </button>
            )}
          </div>
        </div>
      ))}
      {hidden > 0 && <p className="text-xs text-ink-soft">And {hidden} more after that.</p>}
    </div>
  );
}
