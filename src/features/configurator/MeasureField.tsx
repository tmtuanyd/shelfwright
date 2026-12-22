"use client";

import { useId, useState } from "react";

type MeasureFieldProps = {
  label: string;
  value: number;
  /** Called once, when the customer leaves the field or presses Enter. */
  onSubmit: (value: number) => void;
  /** Why the size cannot be changed here. */
  lockedBecause?: string;
  hideLabel?: boolean;
};

/** A size typed in millimetres. What is typed stays put until it is finished. */
export function MeasureField({ label, value, onSubmit, lockedBecause, hideLabel = false }: MeasureFieldProps) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);

  const submit = () => {
    if (typed === null) return;
    const size = Number(typed);
    setTyped(null);
    if (typed.trim() !== "" && Number.isFinite(size)) onSubmit(size);
  };

  return (
    <div className="flex items-center gap-1" title={lockedBecause}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium"}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        className="measure figures text-base font-semibold disabled:text-ink-soft"
        value={typed ?? value}
        disabled={Boolean(lockedBecause)}
        onChange={(event) => setTyped(event.target.value)}
        onFocus={(event) => event.target.select()}
        onBlur={submit}
        onKeyDown={(event) => {
          if (event.key === "Enter") submit();
          if (event.key === "Escape") setTyped(null);
        }}
      />
      <span className="text-xs text-ink-soft">mm</span>
    </div>
  );
}
