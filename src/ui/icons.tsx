import type { ReactNode } from "react";

/** Line icons on a 20 px grid. They are decoration: the button around them carries the name. */
function icon(paths: ReactNode) {
  return function Icon({ className = "size-5" }: { className?: string }) {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {paths}
      </svg>
    );
  };
}

export const UndoIcon = icon(<path d="M7.5 4 4 7.5 7.5 11M4.5 7.5h7a4.25 4.25 0 0 1 0 8.5H8" />);
export const RedoIcon = icon(<path d="M12.5 4 16 7.5 12.5 11M15.5 7.5h-7a4.25 4.25 0 0 0 0 8.5H12" />);
export const PlusIcon = icon(<path d="M10 4.5v11M4.5 10h11" />);
export const MinusIcon = icon(<path d="M4.5 10h11" />);
export const CloseIcon = icon(<path d="m5.5 5.5 9 9M14.5 5.5l-9 9" />);
export const CheckIcon = icon(<path d="m4.5 10.5 3.5 3.5 7.5-8" />);
export const FrontViewIcon = icon(<path d="M4 7V4h3M13 4h3v3M16 13v3h-3M7 16H4v-3M8 10h4M10 8v4" />);
export const DownloadIcon = icon(<path d="M10 3.5v9M6.5 9.25 10 12.75l3.5-3.5M4 16.25h12" />);
export const LinkIcon = icon(<path d="M8.25 11.75a3 3 0 0 0 4.25 0l2.75-2.75a3 3 0 0 0-4.25-4.25l-.75.75M11.75 8.25a3 3 0 0 0-4.25 0L4.75 11A3 3 0 0 0 9 15.25l.75-.75" />);
export const SunIcon = icon(
  <>
    <circle cx="10" cy="10" r="3.25" />
    <path d="M10 2.75v1.5M10 15.75v1.5M2.75 10h1.5M15.75 10h1.5M4.9 4.9l1.05 1.05M14.05 14.05l1.05 1.05M4.9 15.1l1.05-1.05M14.05 5.95l1.05-1.05" />
  </>,
);
export const MoonIcon = icon(<path d="M16 11.75A6.5 6.5 0 0 1 8.25 4a6.5 6.5 0 1 0 7.75 7.75Z" />);
