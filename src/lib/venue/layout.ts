import type { TableItem, TableShape, VenueItem, Zone } from "./types";

export const MIN_SEATS = 1;
export const MAX_SEATS = 12;
/** Gap from a table's edge to the centre of a chair. */
const CHAIR_OFFSET = 0.32;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Rounds to 10 cm when snapping is on, otherwise to 1 cm. */
export const snap = (value: number, on: boolean) =>
  on ? Math.round(value * 10) / 10 : Math.round(value * 100) / 100;

export type ChairSpot = {
  /** Centre, relative to the table's centre, before the table's own turn. */
  x: number;
  y: number;
  /** Degrees; the chair's back faces away from the table. */
  turn: number;
};

/**
 * Where a table's chairs stand. Round tables spread them evenly. Square
 * tables deal them round the four sides. Long tables fill the two long
 * sides and, from six seats, put one at each end.
 */
export function chairSpots(
  table: Pick<TableItem, "shape" | "w" | "d" | "seats">,
): ChairSpot[] {
  const { shape, w, d, seats } = table;
  const spots: ChairSpot[] = [];

  if (shape === "round") {
    const r = w / 2 + CHAIR_OFFSET;
    for (let i = 0; i < seats; i++) {
      const angle = -90 + (i * 360) / seats;
      const rad = (angle * Math.PI) / 180;
      spots.push({
        x: r * Math.cos(rad),
        y: r * Math.sin(rad),
        turn: angle - 90,
      });
    }
    return spots;
  }

  const sides = { top: 0, bottom: 0, left: 0, right: 0 };
  if (shape === "square") {
    const order = ["top", "bottom", "left", "right"] as const;
    for (let i = 0; i < seats; i++) sides[order[i % 4]]++;
  } else {
    const ends = seats >= 6 ? 2 : 0;
    sides.top = Math.ceil((seats - ends) / 2);
    sides.bottom = Math.floor((seats - ends) / 2);
    sides.left = ends / 2;
    sides.right = ends / 2;
  }

  const along = (count: number, length: number) =>
    Array.from(
      { length: count },
      (_, k) => -length / 2 + (length * (k + 0.5)) / count,
    );

  for (const x of along(sides.top, w))
    spots.push({ x, y: -d / 2 - CHAIR_OFFSET, turn: 180 });
  for (const x of along(sides.bottom, w))
    spots.push({ x, y: d / 2 + CHAIR_OFFSET, turn: 0 });
  for (const y of along(sides.left, d))
    spots.push({ x: -w / 2 - CHAIR_OFFSET, y, turn: 90 });
  for (const y of along(sides.right, d))
    spots.push({ x: w / 2 + CHAIR_OFFSET, y, turn: -90 });
  return spots;
}

/** How far an item's footprint reaches past its own edges: chairs for tables. */
export const reach = (item: VenueItem) =>
  item.kind === "table" && item.seats > 0 ? 0.7 : 0.12;

/** Size a table takes when its shape changes. */
export function shapeSize(
  shape: TableShape,
  seats: number,
): { w: number; d: number } {
  if (shape === "round")
    return seats > 4
      ? { w: 1.4, d: 1.4 }
      : seats > 2
        ? { w: 1.1, d: 1.1 }
        : { w: 0.8, d: 0.8 };
  if (shape === "square") return { w: 0.9, d: 0.9 };
  return { w: longTableLength(seats, 1.8), d: 0.9 };
}

/** A long table grows so every chair on a long side has 60 cm. */
export function longTableLength(seats: number, current: number) {
  const perSide = Math.ceil((seats - (seats >= 6 ? 2 : 0)) / 2);
  return Math.max(current, 1.2, 0.6 * perSide);
}

/** The next free table number in a zone: 9 after 1 to 8, T5 after T1 to T4. */
export function nextTableLabel(zone: Zone): string {
  const taken = new Set(
    zone.items
      .filter((item) => item.kind === "table")
      .map((item) => (item as TableItem).label),
  );
  let n = 1;
  while (taken.has(zone.prefix + n)) n++;
  return zone.prefix + n;
}
