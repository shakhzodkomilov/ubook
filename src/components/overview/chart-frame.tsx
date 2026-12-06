import type { ReactNode } from "react";

/** Y ticks on the left, x labels below, a recessive grid at 0, half and full. */
export function ChartFrame({
  yTicks,
  xLabels,
  height,
  children,
}: {
  yTicks: string[];
  xLabels: string[];
  height: number;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-2" style={{ height }}>
      <div
        aria-hidden="true"
        className="-mt-[7px] flex w-10 shrink-0 flex-col justify-between pb-6 text-right text-xs text-muted-foreground tabular-nums"
      >
        {yTicks.map((tick, index) => (
          <span key={index}>{tick}</span>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="relative flex-1 border-b border-border bg-[linear-gradient(var(--color-muted)_1px,transparent_1px)] bg-[length:100%_50%]">
          {children}
        </div>
        <div
          aria-hidden="true"
          className="flex h-6 justify-between pt-1.5 text-xs text-muted-foreground tabular-nums"
        >
          {xLabels.map((label, index) => (
            <span key={index}>{label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The dark label that follows the pointer over a chart. */
export function ChartTip({
  left,
  children,
}: {
  left: number;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-lg bg-foreground px-3 py-2 text-sm whitespace-nowrap text-background"
      style={{ left: `${Math.min(88, Math.max(12, left))}%` }}
    >
      {children}
    </div>
  );
}
