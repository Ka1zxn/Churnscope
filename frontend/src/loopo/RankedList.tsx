// Adapted from Ingot UI's Loopo components (https://ingotui.com/systems/loopo).
import type * as React from "react";
import { soft, series } from "./Meters";
type RankedRow = {
  label: string;
  value: number;
  code?: string;
};

type RankedListProps = {
  rows: RankedRow[];
  color?: string;
  title?: string;
};

// Row-background bars: the row itself is the bar (pale fill = share), label inside, value at the end.
function RankedList({
  rows,
  color = series[0],
  title = "Feature",
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "color" | "title"> & RankedListProps) {
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <div data-slot="ranked-list" className={className} {...props}>
      <div
        data-slot="ranked-list-header"
        className="mb-2 flex justify-between px-1 text-[11px] font-medium uppercase tracking-[0.04em] text-fu-muted"
      >
        <span>{title}</span>
        <span>AP decrease</span>
      </div>
      <ul data-slot="ranked-list-rows" className="flex flex-col gap-1">
        {rows.map((r, i) => (
          <li
            key={r.label}
            data-slot="ranked-list-row"
            className="relative flex h-9 items-center overflow-hidden rounded-sm px-2.5 text-[13px]"
          >
            <span
              data-slot="ranked-list-bar"
              className="absolute inset-y-0 left-0 rounded-sm"
              style={{
                width: (max > 0 ? Math.max(0, r.value) / max : 0) * 100 + "%",
                background: i === 0 ? soft(color, 0.86) : soft(color, 0.93),
                boxShadow: "inset 0 0 0 1px " + soft(color, 0.8),
              }}
            />
            {r.code && (
              <span className="relative mr-2 w-6 font-fu-mono text-[11px] text-muted-foreground">
                {r.code}
              </span>
            )}
            <span className="relative flex-1 text-fu-body">{r.label}</span>
            <span className="relative font-medium tabular-nums text-foreground">
              {r.value.toFixed(3)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { RankedList, type RankedListProps, type RankedRow };
