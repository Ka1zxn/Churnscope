// Adapted from Ingot UI's Loopo components (https://ingotui.com/systems/loopo).
import type * as React from "react";

// Tint ranked rows using the Loopo surface color.
export function soft(hex: string, amount: number) {
  return (
    "color-mix(in srgb, " +
    hex +
    ", var(--fu-mix, #ffffff) " +
    Math.round(amount * 1000) / 10 +
    "%)"
  );
}

export const series = [
  "var(--fu-accent)",
  "var(--fu-series-2)",
  "var(--fu-positive)",
  "var(--fu-series-4)",
];
type PillMeterProps = Omit<React.ComponentProps<"div">, "color"> & {
  value: number;
  max?: number;
  pills?: number;
  color?: string;
  label?: string;
};

// Capacity / quota as tall pills: filled pills encode the measured share.
function PillMeter({
  value,
  max = 100,
  pills = 24,
  color = series[0],
  label = "Share",
  className,
  ...props
}: PillMeterProps) {
  const on = Math.round((value / max) * pills);
  return (
    <div data-slot="pill-meter" className={className} {...props}>
      <div
        data-slot="pill-meter-track"
        className="pill-track"
        role="meter"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label}
      >
        {Array.from({ length: pills }, (_, i) => (
          <span
            key={i}
            data-slot="pill-meter-pill"
            data-filled={i < on || undefined}
            className="flex-1 rounded-full"
            style={
              i < on
                ? { background: color }
                : { background: "var(--fu-grid-base)" }
            }
          />
        ))}
      </div>
    </div>
  );
}

export { PillMeter, type PillMeterProps };

type HatchTrackRow = {
  label: string;
  value: number;
  meta?: string;
};

type HatchTrackListProps = Omit<React.ComponentProps<"ul">, "color"> & {
  rows: HatchTrackRow[];
};

// Share of total in a list: gradient fill on a hatched pale track, value at the end.
function HatchTrackList({ rows, className, ...props }: HatchTrackListProps) {
  return (
    <ul data-slot="hatch-track-list" className={className} {...props}>
      {rows.map((r, i) => (
        <li
          key={r.label}
          data-slot="hatch-track-list-item"
          className="flex flex-col gap-1.5"
        >
          <div className="flex items-baseline justify-between text-[13px]">
            <span className="text-fu-body">{r.label}</span>
            <span className="tabular-nums text-fu-muted">
              {r.meta && (
                <span className="mr-2 font-medium text-fu-ink">{r.meta}</span>
              )}
              {r.value}%
            </span>
          </div>
          <div data-slot="hatch-track-list-track" className="hatch">
            <div
              data-slot="hatch-track-list-fill"
              className="hatch-fill"
              style={{
                width: r.value + "%",
                backgroundColor: [
                  series[0],
                  "var(--fu-series-3)",
                  series[1],
                  series[2],
                ][i % 4],
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export { HatchTrackList, type HatchTrackListProps, type HatchTrackRow };
