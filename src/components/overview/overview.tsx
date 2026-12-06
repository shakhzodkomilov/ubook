"use client";

import { MoveRight, TrendingDown, TrendingUp } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import {
  OCCUPANCY_HOURS,
  PERIODS,
  compare,
  niceMax,
  noShowsByWeekday,
  occupancy,
  points,
  sampleDays,
  type Day,
  type Period,
  type Point,
} from "@/lib/analytics/sample";
import { cn } from "@/lib/utils";

import { ChartFrame, ChartTip } from "./chart-frame";

const SEGMENT_BUTTON =
  "min-h-9 rounded-md px-3.5 font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-press";
const CARD =
  "min-w-0 rounded-2xl bg-card p-6 shadow-[0_1px_2px_color-mix(in_oklab,var(--shade)_18%,transparent),inset_0_0_0_1px_var(--color-border)]";

function useDates() {
  const t = useTranslations("dates");
  return {
    short: (date: Date) =>
      t("dayMonth", {
        day: date.getDate(),
        month: t(`months.${date.getMonth()}`),
      }),
    weekday: (index: number) => t(`weekdays.${index}`),
  };
}

/** Title, one plain sentence that answers "so what?", then the figure. */
function CardHeader({
  id,
  title,
  summary,
  aside,
}: {
  id: string;
  title: string;
  summary: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        <p className="text-[15px] text-muted-foreground">{summary}</p>
      </div>
      {aside}
    </div>
  );
}

/** A figure set large in the text face, so it reads at a glance. */
function Figure({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-semibold text-foreground tabular-nums">
      {children}
    </span>
  );
}

/**
 * Traffic-light verdicts, always shown with a word or a number too.
 * VERDICT_COLOR names the base tokens (--success...), which always exist;
 * Tailwind only outputs the --color-* aliases that some class uses.
 */
type Verdict = "good" | "watch" | "bad";
const VERDICT_COLOR: Record<Verdict, string> = {
  good: "success",
  watch: "caution",
  bad: "destructive",
};
const VERDICT_FILL: Record<Verdict, string> = {
  good: "bg-success",
  watch: "bg-caution",
  bad: "bg-destructive",
};
const VERDICT_BADGE: Record<Verdict, string> = {
  good: "bg-success/12 text-success",
  watch: "bg-warning/12 text-warning",
  bad: "bg-destructive/12 text-destructive",
};
/** A change within this share of the previous value is "about the same". */
const SAME_WITHIN = 0.02;
/** No-show rate per weekday: good below the first, bad above the second. */
const NO_SHOW_GOOD = 0.05;
const NO_SHOW_BAD = 0.07;
/** Table occupancy: too empty below the first; good between the other two. */
const OCC_EMPTY = 0.3;
const OCC_GOOD_FROM = 0.6;
const OCC_GOOD_TO = 0.9;
const OCC_LABEL = {
  bad: "occEmpty",
  watch: "occWatch",
  good: "occGood",
} as const;

const noShowVerdict = (rate: number): Verdict =>
  rate < NO_SHOW_GOOD ? "good" : rate > NO_SHOW_BAD ? "bad" : "watch";
const occupancyVerdict = (value: number): Verdict =>
  value < OCC_EMPTY
    ? "bad"
    : value >= OCC_GOOD_FROM && value <= OCC_GOOD_TO
      ? "good"
      : "watch";

export function Overview() {
  const t = useTranslations("overview");
  const format = useFormatter();
  const dates = useDates();
  const [period, setPeriod] = useState<Period>(30);
  const [view, setView] = useState<"charts" | "table">("charts");

  const days = useMemo(() => sampleDays(), []);
  const pts = useMemo(() => points(days, period), [days, period]);
  const { current, previous } = useMemo(
    () => compare(days, period),
    [days, period],
  );
  const weekly = period === 90;
  const first = days.at(-period)!.date;
  const last = days.at(-1)!.date;

  const mln = (soum: number) =>
    format.number(soum / 1e6, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  const pct = (value: number) =>
    format.number(value, { style: "percent", maximumFractionDigits: 1 });
  const pointLabel = (point: Point) =>
    weekly
      ? t("weekOf", { date: dates.short(point.start) })
      : `${dates.weekday(point.start.getDay())}, ${dates.short(point.start)}`;

  const kpis = [
    {
      label: t("kpi.bookings"),
      value: format.number(current.bookings),
      before: format.number(previous.bookings),
      change: current.bookings / previous.bookings - 1,
      goodWhenUp: true,
    },
    {
      label: t("kpi.revenue"),
      value: t("money", { value: mln(current.revenue) }),
      before: t("money", { value: mln(previous.revenue) }),
      change: current.revenue / previous.revenue - 1,
      goodWhenUp: true,
    },
    {
      label: t("kpi.guests"),
      value: format.number(current.guests),
      before: format.number(previous.guests),
      change: current.guests / previous.guests - 1,
      goodWhenUp: true,
    },
    {
      label: t("kpi.noShowRate"),
      value: pct(current.noShowRate),
      before: pct(previous.noShowRate),
      change: current.noShowRate - previous.noShowRate,
      relative: current.noShowRate / previous.noShowRate - 1,
      points: true,
      goodWhenUp: false,
    },
  ];

  // 7 days: label every day. Longer periods: four evenly spaced dates.
  const n = pts.length;
  const xLabels =
    period === 7
      ? pts.map((p) => dates.weekday(p.start.getDay()))
      : [0, Math.floor((n - 1) / 3), Math.floor((2 * (n - 1)) / 3), n - 1].map(
          (i) => dates.short(pts[i].start),
        );

  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-[1320px] flex-col gap-6 px-4 pt-6 pb-16 text-[15px] sm:px-8"
    >
      <header className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="min-w-0 flex-[1_1_280px]">
          <h1 className="text-[28px] leading-tight font-semibold tracking-display">
            {t("title")}
          </h1>
          <p className="mt-1 text-muted-foreground">
            {t("range", {
              start: dates.short(first),
              end: dates.short(last),
              year: last.getFullYear(),
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div
            role="group"
            aria-label={t("periodLabel")}
            className="inline-flex gap-0.5 rounded-[10px] bg-secondary p-1"
          >
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={p === period}
                onClick={() => setPeriod(p)}
                className={SEGMENT_BUTTON}
              >
                {t("period", { count: p })}
              </button>
            ))}
          </div>
          <div
            role="group"
            aria-label={t("showAs")}
            className="inline-flex gap-0.5 rounded-[10px] bg-secondary p-1"
          >
            <button
              type="button"
              aria-pressed={view === "charts"}
              onClick={() => setView("charts")}
              className={SEGMENT_BUTTON}
            >
              {t("charts")}
            </button>
            <button
              type="button"
              aria-pressed={view === "table"}
              onClick={() => setView("table")}
              className={SEGMENT_BUTTON}
            >
              {t("table")}
            </button>
          </div>
        </div>
      </header>

      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4">
        {kpis.map((kpi) => {
          const up = kpi.change >= 0;
          const relative = kpi.relative ?? kpi.change;
          const verdict: Verdict =
            Math.abs(relative) < SAME_WITHIN
              ? "watch"
              : up === kpi.goodWhenUp
                ? "good"
                : "bad";
          const Trend =
            verdict === "watch" ? MoveRight : up ? TrendingUp : TrendingDown;
          const changeText = kpi.points
            ? t("points", {
                value: format.number(kpi.change * 100, {
                  maximumFractionDigits: 1,
                  signDisplay: "exceptZero",
                }),
              })
            : format.number(kpi.change, {
                style: "percent",
                maximumFractionDigits: 1,
                signDisplay: "exceptZero",
              });
          return (
            <div
              key={kpi.label}
              className={cn(CARD, "flex flex-col gap-2 p-5")}
            >
              <dt className="font-medium text-muted-foreground">{kpi.label}</dt>
              <dd className="text-[32px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
                {kpi.value}
              </dd>
              <dd className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold tabular-nums",
                    VERDICT_BADGE[verdict],
                  )}
                >
                  <Trend
                    aria-hidden="true"
                    className="size-3.5"
                    strokeWidth={2.2}
                  />
                  {changeText}
                  <span className="font-medium">{t(`verdict.${verdict}`)}</span>
                </span>
                <span className="text-muted-foreground">
                  {t("vsPrevious", { value: kpi.before, count: period })}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>

      {view === "charts" ? (
        <>
          <BookingsChart
            pts={pts}
            period={period}
            xLabels={xLabels}
            pointLabel={pointLabel}
          />
          <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <RevenueChart
              pts={pts}
              weekly={weekly}
              xLabels={xLabels}
              pointLabel={pointLabel}
              mln={mln}
            />
            <GuestsPanel days={days} period={period} pct={pct} />
          </div>
          <OccupancyGrid period={period} />
        </>
      ) : (
        <FiguresTable
          pts={pts}
          weekly={weekly}
          pointLabel={pointLabel}
          mln={mln}
          pct={pct}
        />
      )}
    </main>
  );
}

function BookingsChart({
  pts,
  period,
  xLabels,
  pointLabel,
}: {
  pts: Point[];
  period: Period;
  xLabels: string[];
  pointLabel: (point: Point) => string;
}) {
  const t = useTranslations("overview.bookings");
  const format = useFormatter();
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...pts.map((p) => p.bookings)));
  const average = pts.reduce((total, p) => total + p.bookings, 0) / pts.length;
  // The bars that matter get the accent: the last 7 days, or the latest bar.
  const accentCount = period === 30 ? 7 : 1;
  const accentFrom = pts.length - accentCount;
  const accentSum = pts
    .slice(accentFrom)
    .reduce((total, p) => total + p.bookings, 0);
  const accentLabel =
    period === 90
      ? t("latestWeek")
      : period === 7
        ? t("yesterday")
        : t("last7");

  return (
    <section
      aria-labelledby="bookings-title"
      className={cn(CARD, "flex flex-col gap-5")}
    >
      <CardHeader
        id="bookings-title"
        title={t("title")}
        summary={t.rich("summary", {
          average: format.number(Math.round(average)),
          unit: period === 90 ? "week" : "day",
          b: (chunks) => <Figure>{chunks}</Figure>,
        })}
        aside={
          <ul
            aria-label={t("legend")}
            className="flex flex-wrap gap-x-5 gap-y-2 text-sm"
          >
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-3 rounded bg-series" />
              {accentLabel}
              <span className="font-semibold tabular-nums">
                {format.number(accentSum)}
              </span>
            </li>
            <li className="flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden="true"
                className="size-3 rounded bg-series-quiet"
              />
              {t("earlier")}
            </li>
            <li className="flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden="true"
                className="w-4 border-t-2 border-dashed border-foreground/60"
              />
              {t("averageLegend")}
            </li>
          </ul>
        }
      />
      <ChartFrame
        height={260}
        yTicks={[format.number(max), format.number(max / 2), "0"]}
        xLabels={xLabels}
      >
        <div className="absolute inset-0 flex items-end gap-0.5">
          {pts.map((p, i) => (
            <div
              key={i}
              className={cn(
                "min-w-0 flex-1 rounded-t transition-opacity duration-150",
                i >= accentFrom ? "bg-series" : "bg-series-quiet",
                hover !== null && hover !== i && "opacity-40",
              )}
              style={{ height: `${(p.bookings / max) * 100}%` }}
            />
          ))}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-foreground/60"
          style={{ bottom: `${(average / max) * 100}%` }}
        >
          <span className="absolute -top-6 right-0 rounded bg-card/90 px-1.5 text-xs font-semibold tabular-nums">
            {format.number(Math.round(average))}
          </span>
        </div>
        <HoverColumns count={pts.length} onHover={setHover} />
        {hover !== null && (
          <ChartTip left={((hover + 0.5) / pts.length) * 100}>
            <div>{pointLabel(pts[hover])}</div>
            <div className="font-semibold">
              {t("tip", { count: pts[hover].bookings })}
            </div>
          </ChartTip>
        )}
      </ChartFrame>
    </section>
  );
}

/** Invisible full-height columns, one per point, that report which one the pointer is over. */
function HoverColumns({
  count,
  onHover,
}: {
  count: number;
  onHover: (index: number | null) => void;
}) {
  return (
    <div className="absolute inset-0 flex" onMouseLeave={() => onHover(null)}>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="h-full flex-1"
          onMouseEnter={() => onHover(i)}
        />
      ))}
    </div>
  );
}

function RevenueChart({
  pts,
  weekly,
  xLabels,
  pointLabel,
  mln,
}: {
  pts: Point[];
  weekly: boolean;
  xLabels: string[];
  pointLabel: (point: Point) => string;
  mln: (soum: number) => string;
}) {
  const t = useTranslations("overview");
  const format = useFormatter();
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...pts.map((p) => p.revenue / 1e6)));
  const best = pts.reduce(
    (top, p) => (p.revenue > top.revenue ? p : top),
    pts[0],
  );
  const xy = (p: Point, i: number) => [
    pts.length === 1 ? 500 : (i / (pts.length - 1)) * 1000,
    100 - (p.revenue / 1e6 / max) * 100,
  ];
  const line = pts
    .map(
      (p, i) =>
        `${i ? "L" : "M"}${xy(p, i)
          .map((v) => v.toFixed(1))
          .join(" ")}`,
    )
    .join(" ");
  const at = hover !== null ? xy(pts[hover], hover) : null;

  return (
    <section
      aria-labelledby="revenue-title"
      className={cn(CARD, "flex flex-col gap-5")}
    >
      <CardHeader
        id="revenue-title"
        title={t("revenue.title")}
        summary={t.rich("revenue.summary", {
          when: pointLabel(best),
          value: mln(best.revenue),
          unit: weekly ? "week" : "day",
          b: (chunks) => <Figure>{chunks}</Figure>,
        })}
      />
      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">
          {t("revenue.axis")}
        </span>
        <ChartFrame
          height={220}
          yTicks={[format.number(max), format.number(max / 2), "0"]}
          xLabels={xLabels}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
          >
            <path
              d={`${line} L1000 100 L0 100 Z`}
              className="fill-series"
              fillOpacity={0.1}
            />
            <path
              d={line}
              fill="none"
              className="stroke-series"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {at && hover !== null && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-px bg-muted-foreground"
                style={{ left: `${at[0] / 10}%` }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -mt-[5px] -ml-[5px] size-2.5 rounded-full bg-series shadow-[0_0_0_2px_var(--color-card)]"
                style={{ left: `${at[0] / 10}%`, top: `${at[1]}%` }}
              />
              <ChartTip left={at[0] / 10}>
                <div>{pointLabel(pts[hover])}</div>
                <div className="font-semibold">
                  {t("money", { value: mln(pts[hover].revenue) })}
                </div>
              </ChartTip>
            </>
          )}
          <HoverColumns count={pts.length} onHover={setHover} />
        </ChartFrame>
      </div>
    </section>
  );
}

function GuestsPanel({
  days,
  period,
  pct,
}: {
  days: Day[];
  period: Period;
  pct: (value: number) => string;
}) {
  const t = useTranslations("overview.guests");
  const tLegend = useTranslations("overview.legend");
  const format = useFormatter();
  const dates = useDates();
  const current = days.slice(-period);
  const returning = current.reduce((total, d) => total + d.returningGuests, 0);
  const fresh = current.reduce((total, d) => total + d.newGuests, 0);
  const returningShare = returning / (returning + fresh);
  const byWeekday = noShowsByWeekday(days, period);
  const highest = Math.max(...byWeekday.map((d) => d.rate)) || 1;
  const worst = byWeekday.find((d) => d.rate === highest)!;

  return (
    <section
      aria-labelledby="guests-title"
      className={cn(CARD, "flex flex-col gap-6")}
    >
      <div className="flex flex-col gap-4">
        <CardHeader
          id="guests-title"
          title={t("title")}
          summary={t.rich("summary", {
            share: pct(returningShare),
            b: (chunks) => <Figure>{chunks}</Figure>,
          })}
        />
        <div
          role="img"
          aria-label={t("split", {
            returning: pct(returningShare),
            fresh: pct(1 - returningShare),
          })}
          className="flex h-4 gap-0.5"
        >
          <div className="rounded-l-md bg-series" style={{ flex: returning }} />
          <div
            className="rounded-r-md bg-series-quiet"
            style={{ flex: fresh }}
          />
        </div>
        <dl className="grid grid-cols-2 gap-4">
          {[
            {
              label: t("returning"),
              value: returning,
              share: returningShare,
              swatch: "bg-series",
            },
            {
              label: t("new"),
              value: fresh,
              share: 1 - returningShare,
              swatch: "bg-series-quiet",
            },
          ].map((row) => (
            <div key={row.label}>
              <dt className="flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn("size-3 rounded", row.swatch)}
                />
                {row.label}
              </dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">
                {format.number(row.value)}
                <span className="ml-2 text-base font-medium text-muted-foreground">
                  {pct(row.share)}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex flex-col gap-3 border-t border-border pt-5">
        <div>
          <h3 className="font-semibold">{t("noShows")}</h3>
          <p className="text-sm text-muted-foreground">
            {t("noShowsSummary", {
              day: dates.weekday(worst.weekday),
              rate: pct(worst.rate),
            })}
          </p>
        </div>
        <Legend
          items={[
            { verdict: "good", label: tLegend("noShowGood") },
            { verdict: "watch", label: tLegend("noShowWatch") },
            { verdict: "bad", label: tLegend("noShowBad") },
          ]}
        />
        <ol className="flex flex-col gap-2.5">
          {byWeekday.map((day) => (
            <li
              key={day.weekday}
              className="grid grid-cols-[44px_minmax(0,1fr)_56px] items-center gap-3"
            >
              <span className="text-muted-foreground">
                {dates.weekday(day.weekday)}
              </span>
              <span aria-hidden="true" className="h-2.5 rounded-full bg-muted">
                <span
                  className={cn(
                    "block h-full rounded-full",
                    VERDICT_FILL[noShowVerdict(day.rate)],
                  )}
                  style={{ width: `${(day.rate / highest) * 100}%` }}
                />
              </span>
              <span
                className={cn(
                  "text-right tabular-nums",
                  day === worst && "font-semibold",
                )}
              >
                {pct(day.rate)}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function OccupancyGrid({ period }: { period: Period }) {
  const t = useTranslations("overview.occupancy");
  const tLegend = useTranslations("overview.legend");
  const dates = useDates();
  const grid = useMemo(() => occupancy(), []);
  const [hover, setHover] = useState<{ row: number; column: number } | null>(
    null,
  );
  // Rows run Monday to Sunday; Date counts Sunday as 0.
  const weekdayOf = (row: number) => (row + 1) % 7;

  let busiest = { row: 0, column: 0, value: 0 };
  grid.forEach((cells, row) =>
    cells.forEach((value, column) => {
      if (value > busiest.value) busiest = { row, column, value };
    }),
  );

  return (
    <section
      aria-labelledby="occupancy-title"
      className={cn(CARD, "flex flex-col gap-5")}
    >
      <CardHeader
        id="occupancy-title"
        title={t("title")}
        summary={t.rich("summary", {
          count: period,
          day: dates.weekday(weekdayOf(busiest.row)),
          hour: OCCUPANCY_HOURS[busiest.column],
          percent: Math.round(busiest.value * 100),
          b: (chunks) => <Figure>{chunks}</Figure>,
        })}
        aside={
          <Legend
            items={[
              { verdict: "bad", label: tLegend("occEmpty") },
              { verdict: "watch", label: tLegend("occWatch") },
              { verdict: "good", label: tLegend("occGood") },
            ]}
          />
        }
      />
      <div
        className="grid grid-cols-[40px_repeat(12,minmax(0,1fr))] gap-1"
        onMouseLeave={() => setHover(null)}
      >
        <span />
        {OCCUPANCY_HOURS.map((hour) => (
          <span
            key={hour}
            className="pb-1 text-center text-xs text-muted-foreground tabular-nums"
          >
            {hour}
          </span>
        ))}
        {grid.map((cells, row) => [
          <span
            key={`day-${row}`}
            className="flex items-center text-sm text-muted-foreground"
          >
            {dates.weekday(weekdayOf(row))}
          </span>,
          ...cells.map((value, column) => {
            const percent = Math.round(value * 100);
            return (
              <div
                key={`${row}-${column}`}
                onMouseEnter={() => setHover({ row, column })}
                className={cn(
                  "grid h-10 min-w-0 place-items-center rounded-md text-xs font-medium tabular-nums",
                  "text-foreground",
                  hover?.row === row &&
                    hover.column === column &&
                    "outline-2 outline-offset-1 outline-foreground",
                )}
                style={{
                  background: `color-mix(in srgb, var(--${VERDICT_COLOR[occupancyVerdict(value)]}) ${Math.round(14 + value * 22)}%, var(--card))`,
                }}
              >
                <span className="max-sm:hidden">{percent}</span>
              </div>
            );
          }),
        ])}
      </div>
      <p role="status" className="min-h-6 text-muted-foreground">
        {hover
          ? t("cell", {
              day: dates.weekday(weekdayOf(hover.row)),
              from: OCCUPANCY_HOURS[hover.column],
              to: OCCUPANCY_HOURS[hover.column] + 1,
              percent: Math.round(grid[hover.row][hover.column] * 100),
            }) +
            " · " +
            tLegend(OCC_LABEL[occupancyVerdict(grid[hover.row][hover.column])])
          : t("hint")}
      </p>
    </section>
  );
}

function FiguresTable({
  pts,
  weekly,
  pointLabel,
  mln,
  pct,
}: {
  pts: Point[];
  weekly: boolean;
  pointLabel: (point: Point) => string;
  mln: (soum: number) => string;
  pct: (value: number) => string;
}) {
  const t = useTranslations("overview.figures");
  const format = useFormatter();
  const heads = [
    weekly ? t("week") : t("day"),
    t("bookings"),
    t("revenue"),
    t("returning"),
    t("new"),
    t("noShows"),
  ];
  return (
    <section aria-label={t("label")} className={cn(CARD, "p-0")}>
      <table className="w-full border-collapse text-[15px] tabular-nums">
        <thead>
          <tr className="text-sm text-muted-foreground">
            {heads.map((head, i) => (
              <th
                key={head}
                scope="col"
                className={cn(
                  "sticky top-14 z-10 border-b border-border bg-card px-4 py-3 font-medium lg:top-0",
                  i === 0 ? "rounded-tl-2xl text-left" : "text-right",
                  i === heads.length - 1 && "rounded-tr-2xl",
                  (i === 3 || i === 4) && "max-md:hidden",
                )}
              >
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pts
            .slice()
            .reverse()
            .map((p) => (
              <tr
                key={p.start.toISOString()}
                className="border-b border-border last:border-0 hover:bg-muted"
              >
                <th scope="row" className="h-12 px-4 text-left font-medium">
                  {pointLabel(p)}
                </th>
                <td className="px-4 text-right">{format.number(p.bookings)}</td>
                <td className="px-4 text-right">{mln(p.revenue)}</td>
                <td className="px-4 text-right max-md:hidden">
                  {format.number(p.returningGuests)}
                </td>
                <td className="px-4 text-right max-md:hidden">
                  {format.number(p.newGuests)}
                </td>
                <td className="px-4 text-right">
                  {format.number(p.noShows)}{" "}
                  <span className="text-muted-foreground">
                    ({pct(p.noShows / p.bookings)})
                  </span>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </section>
  );
}

/** Swatches with words, so a colour is never the only clue. */
function Legend({ items }: { items: { verdict: Verdict; label: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {items.map((item) => (
        <li key={item.verdict} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={cn("size-2.5 rounded-full", VERDICT_FILL[item.verdict])}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
