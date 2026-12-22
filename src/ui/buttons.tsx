import type { ComponentProps, ReactNode } from "react";

/** Class names, so links that act as buttons look the same. */
export const primaryButton =
  "pressable inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-ink px-6 text-base font-semibold text-wall hover:bg-ink/88 disabled:cursor-not-allowed disabled:bg-ink/25 disabled:text-ink-soft";
export const quietButton =
  "pressable inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line-strong px-3.5 text-sm font-medium hover:border-ink hover:bg-ink hover:text-wall disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-ink-soft/70";

export function QuietButton({ className = "", ...props }: ComponentProps<"button">) {
  return <button type="button" className={`${quietButton} ${className}`} {...props} />;
}

export function IconButton({ label, className = "", ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`pressable grid size-10 place-items-center rounded-lg hover:bg-ink/10 disabled:cursor-not-allowed disabled:text-ink/30 disabled:hover:bg-transparent ${className}`}
      {...props}
    />
  );
}

type Choice<T extends string> = { value: T; label: ReactNode; /** Why it cannot be chosen now. */ problem?: string | null };

/** One choice out of a few. Radio inputs underneath, so arrow keys and screen readers work. */
export function Segmented<T extends string>(props: { name: string; legend: string; value: T; choices: Choice<T>[]; onChange: (value: T) => void }) {
  return (
    <fieldset className="flex rounded-lg bg-ink/8 p-1">
      <legend className="sr-only">{props.legend}</legend>
      {props.choices.map(({ value, label, problem }) => (
        <label
          key={value}
          title={problem ?? undefined}
          className="pressable flex min-h-8 flex-1 cursor-pointer items-center justify-center rounded-md px-3 text-sm font-medium whitespace-nowrap has-checked:bg-paper has-checked:shadow-[0_1px_2px_#231f2933] has-focus-visible:outline-2 has-focus-visible:outline-ink has-disabled:cursor-not-allowed has-disabled:text-ink-soft/60 not-has-checked:not-has-disabled:hover:bg-ink/8"
        >
          <input
            type="radio"
            name={props.name}
            value={value}
            checked={value === props.value}
            disabled={Boolean(problem) && value !== props.value}
            onChange={() => props.onChange(value)}
            className="sr-only"
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-medium">
      <input type="checkbox" role="switch" checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        aria-hidden
        className="relative h-6 w-10 rounded-full bg-ink/20 transition-colors duration-150 peer-checked:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-paper after:transition-transform after:duration-150 peer-checked:after:translate-x-4"
      />
      {label}
    </label>
  );
}
