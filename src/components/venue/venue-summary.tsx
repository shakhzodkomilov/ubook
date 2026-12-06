"use client";

import { AlertTriangle, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import {
  SIZE_BUCKETS,
  planIssues,
  planStats,
  zoneStats,
} from "@/lib/venue/summary";
import type { Plan, Zone } from "@/lib/venue/types";
import { cn } from "@/lib/utils";

import { GHOST_BUTTON } from "./fields";

type CheckRow = {
  key: string;
  ok: boolean;
  text: string;
  action?: { label: string; run: () => void };
};

const HEADING = "text-sm font-medium text-muted-foreground";
const BAR = "h-2 overflow-hidden rounded bg-muted";
const FILL =
  "block h-full rounded bg-foreground transition-[width] duration-500 ease-out";

/**
 * What the manager has built, across every zone: totals, a checklist of
 * things to fix, each zone's contents, table sizes and how much of the
 * room guests can book online.
 */
export function VenueSummary({
  plan,
  dirty,
  zoneId,
  zoneName,
  onZone,
  onShow,
  onPublish,
}: {
  plan: Plan;
  dirty: boolean;
  zoneId: string;
  zoneName: (zone: Zone) => string;
  onZone: (zoneId: string) => void;
  onShow: (zoneId: string, itemId: number) => void;
  onPublish: () => void;
}) {
  const t = useTranslations("venue.summary");
  const tVenue = useTranslations("venue");
  const stats = planStats(plan);
  const issues = planIssues(plan);
  const byId = new Map(plan.zones.map((z) => [z.id, z]));

  const checks: CheckRow[] = [];
  const tight = issues.filter((i) => i.kind === "tight");
  for (const issue of tight) {
    const zone = byId.get(issue.zoneId);
    if (!zone) continue;
    const args = { zone: zoneName(zone), a: issue.a.label, b: issue.b.label };
    checks.push({
      key: `tight-${issue.a.id}-${issue.b.id}`,
      ok: false,
      text:
        issue.gap < 0
          ? t("overlap", args)
          : t("tight", { ...args, cm: Math.round(issue.gap * 100) }),
      action: {
        label: t("show"),
        run: () => onShow(issue.zoneId, issue.a.id),
      },
    });
  }
  if (!tight.length) checks.push({ key: "room", ok: true, text: t("roomOk") });
  const labels = issues.some((i) => i.kind === "labels");
  checks.push({
    key: "labels",
    ok: !labels,
    text: labels ? t("labelsBad") : t("labelsOk"),
  });
  const empty = issues.find((i) => i.kind === "empty");
  checks.push(
    empty
      ? {
          key: "empty",
          ok: false,
          text: t("emptyBad", {
            names: empty.zoneIds
              .map((id) => byId.get(id))
              .filter((z): z is Zone => !!z)
              .map(zoneName)
              .join(", "),
          }),
          action: { label: t("open"), run: () => onZone(empty.zoneIds[0]) },
        }
      : { key: "empty", ok: true, text: t("emptyOk") },
  );
  checks.push(
    dirty
      ? {
          key: "publish",
          ok: false,
          text: t("unpublished"),
          action: { label: tVenue("publish"), run: onPublish },
        }
      : { key: "publish", ok: true, text: t("publishedOk") },
  );
  const problems = checks.filter((c) => !c.ok).length;

  const maxSize = Math.max(1, ...Object.values(stats.sizes));
  const topSize = SIZE_BUCKETS.reduce((best, b) =>
    stats.sizes[b.key] > stats.sizes[best.key] ? b : best,
  );
  const onlineShare = stats.tables ? stats.onlineTables / stats.tables : 0;

  return (
    <div className="enter-fade flex flex-col gap-6">
      <dl className="grid grid-cols-3 gap-2">
        {(
          [
            ["tables", stats.tables],
            ["seats", stats.seats],
            ["zones", stats.zones],
          ] as const
        ).map(([key, value]) => (
          <div
            key={key}
            className="rounded-xl bg-card p-3 shadow-[inset_0_0_0_1px_var(--color-border)]"
          >
            <dt className="text-sm text-muted-foreground">{t(key)}</dt>
            <dd className="mt-0.5 font-mono text-2xl font-medium tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="checklist" className="flex flex-col gap-1">
        <h2
          id="checklist"
          className={cn(HEADING, "flex items-baseline justify-between")}
        >
          {t("checklist")}
          <span className={problems ? "text-warning" : "text-success"}>
            {problems ? t("toFix", { count: problems }) : t("allGood")}
          </span>
        </h2>
        <ul>
          {checks.map((check) => (
            <li
              key={check.key}
              className="flex items-start gap-2.5 border-t border-border py-2.5 first:border-t-0"
            >
              {check.ok ? (
                <Check
                  aria-hidden="true"
                  className="mt-0.5 size-[18px] shrink-0 text-success"
                  strokeWidth={1.8}
                />
              ) : (
                <AlertTriangle
                  aria-hidden="true"
                  className="mt-0.5 size-[18px] shrink-0 text-warning"
                  strokeWidth={1.8}
                />
              )}
              <span className="min-w-0 flex-1 text-sm">
                <span className="sr-only">
                  {check.ok ? t("done") : t("problem")}:{" "}
                </span>
                {check.text}
              </span>
              {check.action && (
                <button
                  type="button"
                  onClick={check.action.run}
                  className={cn(GHOST_BUTTON, "h-8 px-2.5 text-sm")}
                >
                  {check.action.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="zones-sum" className="flex flex-col gap-1">
        <h2 id="zones-sum" className={HEADING}>
          {t("zones")}
        </h2>
        {plan.zones.map((zone) => {
          const s = zoneStats(zone);
          return (
            <button
              key={zone.id}
              type="button"
              aria-current={zone.id === zoneId}
              onClick={() => onZone(zone.id)}
              className="flex min-h-14 w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left transition-colors hover:bg-secondary aria-[current=true]:bg-card aria-[current=true]:shadow-[inset_0_0_0_1px_var(--color-border)]"
            >
              <span className="flex min-w-0 flex-1 flex-col leading-snug">
                <span className="font-medium">{zoneName(zone)}</span>
                <span className="text-sm text-muted-foreground">
                  {t("zoneMeta", {
                    tables: s.tables,
                    lamps: s.lamps,
                    other: s.other,
                  })}
                </span>
              </span>
              <span className="font-mono text-sm tabular-nums">{s.seats}</span>
            </button>
          );
        })}
      </section>

      <section aria-labelledby="sizes" className="flex flex-col gap-2.5">
        <div>
          <h2 id="sizes" className={HEADING}>
            {t("sizesTitle")}
          </h2>
          <p className="mt-0.5 text-sm">
            {stats.tables
              ? t("sizeNote", { size: t(`sizeShort.${topSize.key}`) })
              : t("noTables")}
          </p>
        </div>
        {SIZE_BUCKETS.map((b) => (
          <div
            key={b.key}
            className="grid grid-cols-[80px_minmax(0,1fr)_auto] items-center gap-2.5 text-sm"
          >
            <span className="text-muted-foreground">{t(`sizes.${b.key}`)}</span>
            <span aria-hidden="true" className={BAR}>
              <span
                className={FILL}
                style={{ width: `${(stats.sizes[b.key] / maxSize) * 100}%` }}
              />
            </span>
            <span className="text-right font-mono tabular-nums">
              {t("tableCount", { count: stats.sizes[b.key] })}
            </span>
          </div>
        ))}
      </section>

      <section aria-labelledby="online" className="flex flex-col gap-2.5">
        <div>
          <h2 id="online" className={HEADING}>
            {t("onlineTitle")}
          </h2>
          <p className="mt-0.5 text-sm">
            {t.rich("online", {
              tables: stats.onlineTables,
              total: stats.tables,
              seats: stats.onlineSeats,
              b: (chunks: ReactNode) => (
                <b className="font-mono font-semibold">{chunks}</b>
              ),
            })}
          </p>
        </div>
        <span aria-hidden="true" className={BAR}>
          <span className={FILL} style={{ width: `${onlineShare * 100}%` }} />
        </span>
        <p className="text-sm text-muted-foreground">{t("onlineNote")}</p>
      </section>
    </div>
  );
}
