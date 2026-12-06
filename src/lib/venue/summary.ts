import type { Plan, TableItem, VenueItem, Zone } from "./types";

/** Chairs take about 45 cm on every side of a table. */
const CHAIR_ROOM = 0.45;
/** Less than this between two tables' chairs and guests can't pass. */
export const WALKWAY_MIN = 0.45;

export const isTable = (item: VenueItem): item is TableItem =>
  item.kind === "table";

export type ZoneStats = {
  tables: number;
  seats: number;
  lamps: number;
  other: number;
};

export function zoneStats(zone: Zone): ZoneStats {
  const tables = zone.items.filter(isTable);
  const lamps = zone.items.filter((item) => item.kind === "lamp").length;
  return {
    tables: tables.length,
    seats: tables.reduce((n, t) => n + t.seats, 0),
    lamps,
    other: zone.items.length - tables.length - lamps,
  };
}

/** Table sizes as the summary groups them: up to 2, 3–4, 5–6 and 7 or more seats. */
export const SIZE_BUCKETS = [
  { key: "two", min: 1, max: 2 },
  { key: "four", min: 3, max: 4 },
  { key: "six", min: 5, max: 6 },
  { key: "large", min: 7, max: Infinity },
] as const;
export type SizeBucket = (typeof SIZE_BUCKETS)[number]["key"];

export type PlanStats = {
  zones: number;
  tables: number;
  seats: number;
  onlineTables: number;
  onlineSeats: number;
  sizes: Record<SizeBucket, number>;
};

export function planStats(plan: Plan): PlanStats {
  const tables = plan.zones.flatMap((zone) => zone.items.filter(isTable));
  const online = tables.filter((t) => t.bookable);
  const sizes = Object.fromEntries(
    SIZE_BUCKETS.map((b) => [
      b.key,
      tables.filter((t) => t.seats >= b.min && t.seats <= b.max).length,
    ]),
  ) as Record<SizeBucket, number>;
  return {
    zones: plan.zones.length,
    tables: tables.length,
    seats: tables.reduce((n, t) => n + t.seats, 0),
    onlineTables: online.length,
    onlineSeats: online.reduce((n, t) => n + t.seats, 0),
    sizes,
  };
}

/** A table's width and depth along the room's axes, after its turn. */
function footprint(table: TableItem) {
  const quarter = Math.round(table.rot / 90) % 2 !== 0;
  return quarter ? { w: table.d, d: table.w } : { w: table.w, d: table.d };
}

/**
 * Free space between two tables once their chairs are counted, in metres.
 * Negative means the chairs overlap. Measured along whichever axis
 * separates them, so a table beside another and one behind it both count.
 */
export function walkway(a: TableItem, b: TableItem): number {
  const fa = footprint(a);
  const fb = footprint(b);
  const alongX = Math.abs(a.x - b.x) - (fa.w + fb.w) / 2 - 2 * CHAIR_ROOM;
  const alongY = Math.abs(a.y - b.y) - (fa.d + fb.d) / 2 - 2 * CHAIR_ROOM;
  return Math.max(alongX, alongY);
}

export type Issue =
  | { kind: "tight"; zoneId: string; a: TableItem; b: TableItem; gap: number }
  | { kind: "labels" }
  | { kind: "empty"; zoneIds: string[] };

/** Problems a manager should fix before guests see the plan. */
export function planIssues(plan: Plan): Issue[] {
  const issues: Issue[] = [];
  for (const zone of plan.zones) {
    const tables = zone.items.filter(isTable);
    for (let i = 0; i < tables.length; i++)
      for (let j = i + 1; j < tables.length; j++) {
        const gap = walkway(tables[i], tables[j]);
        // Rounded to the centimetre so 44.9 cm, shown as 45 cm, is not flagged.
        if (Math.round(gap * 100) < WALKWAY_MIN * 100)
          issues.push({
            kind: "tight",
            zoneId: zone.id,
            a: tables[i],
            b: tables[j],
            gap,
          });
      }
  }
  const labels = plan.zones.flatMap((zone) =>
    zone.items.filter(isTable).map((t) => t.label.trim()),
  );
  if (labels.some((l, i) => !l || labels.indexOf(l) !== i))
    issues.push({ kind: "labels" });
  const empty = plan.zones
    .filter((zone) => !zone.items.some(isTable))
    .map((zone) => zone.id);
  if (empty.length) issues.push({ kind: "empty", zoneIds: empty });
  return issues;
}
